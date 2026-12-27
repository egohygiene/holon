"""Reproduce the opt-in browser, API, and CLI logging trials outside the checkout."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading

FIXTURE = Path(__file__).resolve().parent
ROOT = FIXTURE.parents[2]
SOURCE = ROOT / "blueprints/structured-logging/files"
PACKAGE = Path("packages/structured-logging")


def smoke(root: Path, chromium: str) -> None:
    from playwright.sync_api import sync_playwright

    handler = partial(SimpleHTTPRequestHandler, directory=root / "dist")
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            browser = playwright.chromium.launch(executable_path=chromium)
            print("Chromium", browser.version)
            for variant in ("off", "on"):
                page = browser.new_page()
                messages = []
                page.on("console", lambda event: messages.append(event.text))
                url = f"http://127.0.0.1:{server.server_port}/{variant}/"
                page.goto(url)
                page.get_by_role("heading", name="Ready").wait_for(timeout=5000)
                page.goto(url + "#fail")
                page.reload()
                page.get_by_role("heading", name="Unavailable").wait_for(timeout=5000)
                if any("PRIVATE" in line for line in messages):
                    raise ValueError("sensitive error was printed")
                events = [json.loads(line) for line in messages if line.startswith("{")]
                expected = [{"surface": "browser", "event": "render.failed",
                             "severity": "error", "errorKind": "type"}] if variant == "on" else []
                if events != expected:
                    raise ValueError(f"unexpected browser diagnostics in {variant} build")
                page.close()
            browser.close()
        finally:
            server.shutdown()
            thread.join()


def budget(root: Path, relay: Path) -> None:
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    dirty = subprocess.check_output(["git", "status", "--porcelain", "--", SOURCE, FIXTURE], cwd=ROOT)
    if dirty:
        raise ValueError("commit fixture inputs before attributing a budget to a revision")
    subprocess.run([
        sys.executable, relay.resolve() / "actions/artifact-budget/scripts/artifact_budget.py",
        "--adapter", "filesystem", "--artifact-kind", "static-site",
        "--subject", "holon.logging.static", "--mode", "blocking",
        "--current-path", "dist/on", "--current-revision", revision,
        "--baseline-path", "dist/off", "--baseline-revision", revision,
        "--maximum-increase-bytes", "4096", "--output", "budget.json",
    ], cwd=root, env={**os.environ, "GITHUB_WORKSPACE": str(root), "GITHUB_STEP_SUMMARY": ""}, check=True)
    print((root / "budget.json").read_text())


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--relay", type=Path, help="Relay checkout for the v1 artifact-budget comparison")
    parser.add_argument("--chromium", help="Chromium executable for the optional Playwright smoke test")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="logging-check-") as temp:
        root = Path(temp)
        shutil.copytree(FIXTURE, root, dirs_exist_ok=True, ignore=shutil.ignore_patterns("node_modules", "dist"))
        shutil.copytree(SOURCE / PACKAGE, root / PACKAGE, ignore=shutil.ignore_patterns("node_modules"))
        for directory in (root, root / PACKAGE):
            subprocess.run(["npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund"], cwd=directory, check=True)
        subprocess.run(["node", "node_modules/typescript/bin/tsc"], cwd=root, check=True)
        subprocess.run(["node", "--test", "core.test.mjs", "node.test.mjs"], cwd=root, check=True)
        subprocess.run(["node", "build.mjs"], cwd=root, check=True)
        if args.chromium:
            smoke(root, args.chromium)
        if args.relay:
            budget(root, args.relay)
        # Include serialization and local writes. Keep the synthetic JSON separate from timing output.
        with (root / "events.jsonl").open("w") as output:
            subprocess.run(["node", "benchmark.mjs"], cwd=root, stderr=output, check=True)
        if len((root / "events.jsonl").read_text().splitlines()) != 3100:
            raise ValueError("benchmark emitted an unexpected event count")


if __name__ == "__main__":
    main()
