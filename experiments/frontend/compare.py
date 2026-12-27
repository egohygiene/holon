"""Run the opt-in frontend evaluation in fresh temporary consumers on Linux."""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
from urllib.error import URLError
from urllib.request import urlopen

from playwright.sync_api import sync_playwright
import workspace

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from check_react_vite_fixture import materialize_example, write_aether_fixture

CANDIDATE = {"oxfmt": "0.84.0"}

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def size(path):
    return sum(p.stat().st_size for p in path.rglob("*") if p.is_file() and not p.is_symlink())


def elapsed(start):
    return round((time.monotonic() - start) * 1000, 2)


def run(path, row, label, command, *, required=True, env=None, expected_text=None):
    """Capture exit codes, timings and Linux wait4 peak RSS, without dumping the shell environment."""
    print(path.name, label, file=sys.stderr, flush=True)
    start = time.monotonic()
    with tempfile.TemporaryFile() as log:
        with subprocess.Popen(command, cwd=path, stdout=log, stderr=log, env=env,
                              start_new_session=True) as proc:
            deadline = start + 180
            while True:
                pid, status, usage = os.wait4(proc.pid, os.WNOHANG)
                if pid:
                    break
                if time.monotonic() > deadline:
                    os.killpg(proc.pid, signal.SIGKILL)
                    raise TimeoutError(label)
                time.sleep(0.005)
            proc.returncode = os.waitstatus_to_exitcode(status)
        row[label] = {"argv": command, "exit": proc.returncode, "ms": elapsed(start),
                      "max_rss_kib": usage.ru_maxrss}
        if expected_text:
            log.seek(0)
            row[label]["mapped_line"] = proc.returncode != 0 and expected_text in log.read().decode(errors="replace")
        if proc.returncode and not expected_text:
            log.seek(0)
            print(log.read().decode(errors="replace")[-1500:], file=sys.stderr)
            if required:
                raise RuntimeError(f"{label} failed")


def browser_check(site, browser, runtime):
    """Record bind-to-response and edit-to-visible-refresh. Reject a full page reload."""
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    url = f"http://127.0.0.1:{port}/"
    command = [runtime, "node_modules/vite/bin/vite.js", "--host", "127.0.0.1",
               "--port", str(port), "--strictPort"]
    page = browser.new_page()
    start = time.monotonic()
    server = subprocess.Popen(command, cwd=site, stdout=subprocess.DEVNULL, start_new_session=True)
    source = site / "src/app.tsx"
    original = source.read_text()
    try:
        while time.monotonic() - start < 20 and server.poll() is None:
            try:
                with urlopen(url, timeout=2) as resp:
                    resp.read()
                break
            except (URLError, TimeoutError):
                time.sleep(0.02)
        else:
            raise RuntimeError("Vite did not start")
        startup = elapsed(start)
        page.set_default_timeout(10000)
        page.goto(url)
        page.get_by_role("main").get_by_text("Generic React/Vite foundation", exact=True).wait_for()
        page.get_by_role("navigation", name="Primary navigation").wait_for()
        page.evaluate("window.holonProbe = true")
        start = time.monotonic()
        source.write_text(original.replace("Generic React/Vite foundation", "Hot update verified"))
        page.get_by_text("Hot update verified", exact=True).wait_for()
        update = elapsed(start)
        if not page.evaluate("window.holonProbe === true"):
            raise RuntimeError("Full navigation instead of a hot update")
        return {"startup_ms": startup, "hmr_ms": update, "reload": False}
    finally:
        page.close()
        if server.poll() is None:
            os.killpg(server.pid, signal.SIGTERM)
        server.wait(timeout=15)
        source.write_text(original)


def output(site):
    assets = list((site / "dist/assets").iterdir())
    for suffix in (".css", ".js", ".map"):
        if not any(p.suffix == suffix for p in assets):
            raise ValueError(f"Missing {suffix}")
    for source_map in (p for p in assets if p.suffix == ".map"):
        if not json.loads(source_map.read_text())["sources"]:
            raise ValueError("Empty source map")
    if digest(site / "dist/404.html") != digest(site / "dist/index.html"):
        raise ValueError("Broken static fallback")
    if digest(site / "public/robots.txt") != digest(site / "dist/robots.txt"):
        raise ValueError("Missing public asset")
    return {p.name: {"bytes": p.stat().st_size, "gzip": len(gzip.compress(p.read_bytes(), mtime=0)),
                     "sha256": digest(p)} for p in sorted(assets)}


def measure_site(root, family, browser):
    site = root / family
    materialize_example(ROOT, site, root / "aether")
    bun = family == "bun"
    manifest = site / "package.json"
    package = json.loads(manifest.read_bytes())
    lock = site / "pnpm-lock.yaml"
    if family == "candidate":
        package["devDependencies"].update(CANDIDATE)
        manifest.write_text(json.dumps(package, indent=2) + "\n")
        shutil.copyfile(HERE / "candidate-lock.yaml", lock)
    if bun:
        lock.unlink()
        lock = site / "bun.lock"
        shutil.copyfile(HERE / "bun-lock.fixture", lock)
    row = {"lock_sha256": digest(lock), "dependencies": package["devDependencies"]}
    cache = root / f"{family}-cache"
    manager = "bun" if bun else "pnpm"
    install = [manager, "install", "--frozen-lockfile", "--ignore-scripts"]
    if bun:
        install.extend(["--linker", "isolated"])
    env = os.environ | {"BUN_INSTALL_CACHE_DIR": str(cache / "bun"),
                        "PNPM_HOME": str(cache / "pnpm"), "XDG_CACHE_HOME": str(cache / "xdg")}
    run(site, row, "cold_install", install, env=env)
    row["cache_bytes"] = size(cache)
    row["installed_bytes"] = size(site / "node_modules")
    shutil.rmtree(site / "node_modules")
    # A fresh directory copy simulates a restored runner cache, excluding the download.
    saved = root / "cache-copy"
    shutil.copytree(cache, saved, symlinks=True)
    shutil.rmtree(cache)
    start = time.monotonic()
    shutil.copytree(saved, cache, symlinks=True)
    row["restore_ms"] = elapsed(start)
    shutil.rmtree(saved)
    run(site, row, "restored_install", install + ([] if bun else ["--offline"]), env=env)
    run(site, row, "warm_install", install, env=env)
    if digest(lock) != row["lock_sha256"]:
        raise RuntimeError("Frozen install changed lockfile")
    runtime = "bun" if bun else "node"
    for phase in ("first", "repeat"):
        row[phase] = browser_check(site, browser, runtime)
        run(site, row, phase + "_build", [manager, "run", "build"])
        row[phase]["assets"] = output(site)
    for task in ("lint", "typecheck", "test"):
        run(site, row, task, [manager, "run", task], required=not bun)
    run(site, row, "format", ["node_modules/.bin/biome", "format", "src", "scripts"])
    if family == "candidate":
        run(site, row, "oxfmt", ["node_modules/.bin/oxfmt", "--check", "src", "scripts"], required=False)
    if bun:
        run(site, row, "bun_test", ["bun", "test", "src/app.test.tsx"], required=False)
        run(site, row, "bun_vite", ["bun", "node_modules/vite/bin/vite.js", "build"], required=False)
        run(site, row, "bun_bundle", ["bun", "build", "src/main.tsx", "--outdir", "bundle",
                                      "--minify", "--sourcemap=external"], required=False)
        row["bundle_outputs"] = {str(p.relative_to(site / "bundle")): p.stat().st_size
                                 for p in sorted((site / "bundle").rglob("*")) if p.is_file()}
    # Prove a real Vite worker build without altering the measured base inputs.
    (site / "src/worker.ts").write_text('self.postMessage("ready");\n')
    entry = site / "src/main.tsx"
    saved_entry = entry.read_bytes()
    with entry.open("a") as f:
        f.write('\nnew Worker(new URL("./worker.ts", import.meta.url), {type:"module"});\n')
    run(site, row, "worker", [manager, "run", "build"])
    if not list((site / "dist/assets").glob("worker-*.js")):
        raise RuntimeError("Worker missing from output")
    entry.write_bytes(saved_entry)
    (site / "src/worker.ts").unlink()
    shutil.rmtree(cache)
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    os.environ["CI"] = "true"
    versions = {name: subprocess.check_output([name, "--version"], text=True, cwd=tempfile.gettempdir()).strip()
                for name in ("node", "pnpm", "bun", "task")}
    if (versions["pnpm"], versions["bun"]) != ("11.24.0", "1.5.0"):
        raise RuntimeError("Expected pnpm 11.24.0 and Bun 1.5.0")
    report = {"platform": [platform.system(), platform.machine()], "tools": versions}
    with tempfile.TemporaryDirectory() as directory, sync_playwright() as playwright:
        root = Path(directory)
        write_aether_fixture(root / "aether")
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        report["chromium"] = browser.version
        try:
            for family in ("baseline", "candidate", "bun"):
                report[family] = measure_site(root, family, browser)
                args.output.write_text(json.dumps(report, indent=2) + "\n")
            for manager in ("pnpm", "bun"):
                report[manager + "_workspace"] = workspace.measure(root, manager, run)
            report["rollback"] = workspace.rollback(root / "bun", root / "baseline", run)
            args.output.write_text(json.dumps(report, indent=2) + "\n")
        finally:
            browser.close()


if __name__ == "__main__":
    main()
