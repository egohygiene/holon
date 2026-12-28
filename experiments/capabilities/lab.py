"""Inspect the catalog offline or explicitly run isolated pinned capability trials."""

import argparse
from datetime import date
import gzip
from hashlib import sha256
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

from jsonschema import Draft202012Validator, FormatChecker

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCE = "011f9ac6154009ba23770611922ae8b7d89f39da3f34834d36a217f2172076a5"
BUILDER_LOCK = "52e6aea43ba45eba4a9b168554ad096f4b2807d942f4618935b76a4775aa3cb8"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def manifest(name, version):
    return {"name": "holon-frontend-trial", "version": "0.0.0", "private": True,
            "dependencies": {name: version}}


def check_lock(folder, name, version, expected, license_id):
    """Trials have one dependency. Only the compiler has platform-specific children."""
    lock = folder / "locks" / f"{name}.json"
    require(not lock.is_symlink() and digest(lock) == expected, f"{name} lock changed")
    data = json.loads(lock.read_bytes())
    packages = data["packages"]
    require(data["lockfileVersion"] == 3 and
            packages[""]["dependencies"] == {name: version}, f"{name} lock root mismatch")
    entry = packages["node_modules/" + name]
    require(entry.get("license") == license_id, f"{name} license mismatch")
    if name != "esbuild":
        require(len(packages) == 2 and not entry.get("hasInstallScript"),
                f"{name} needs a new dependency review")
    for key, value in packages.items():
        if not key:
            continue
        package = key.removeprefix("node_modules/")
        spec = f"{package}/-/{package.split('/')[-1]}-{version}.tgz"
        require(value["version"] == version and value["integrity"].startswith("sha512-")
                and value["resolved"] == "https://registry.npmjs.org/" + spec,
                f"{name} must use the reviewed registry graph")
    return lock


def validate(data, folder=HERE):
    schema = json.loads((ROOT / "schemas/frontend-capabilities.v1.schema.json").read_bytes())
    Draft202012Validator(schema, format_checker=FormatChecker()).validate(data)
    raw = folder / "requested.txt"
    require(digest(raw) == data["source"]["sha256"] == SOURCE, "inventory bytes changed")
    requested = raw.read_text().strip().split(", ")
    entries = data["candidates"]
    require([item["requested"] for item in entries] == requested, "inventory order or identity changed")
    observed = date.fromisoformat(data["observed"])
    trials = {}
    for item in entries:
        name, meta, flags = item["requested"], item["registry"], set(item["flags"])
        require((requested.count(name) > 1) == ("duplicate" in flags), f"{name} duplicate")
        require(("native" in item) == ("native-alternative" in flags), f"{name} native review")
        require((meta is None) == ("unavailable" in flags), f"{name} registry presence")
        unresolved = bool(flags & {"ambiguous", "unavailable", "renamed"})
        require(item["resolved"] == (None if unresolved else name)
                and ("investigate" in item) == unresolved, f"{name} identity")
        if meta:
            age = (observed - date.fromisoformat(meta["released"])).days
            require(age >= 0 and (age > 730) == ("review-maintenance" in flags)
                    and (age < 7) == ("recent-release" in flags), f"{name} maintenance")
            require(bool(meta["advisories"]) == ("advisory" in flags), f"{name} advisory")
            require(("-" in meta["version"]) == ("prerelease" in flags), f"{name} version")
            require(meta["license"] or "review-license" in flags, f"{name} missing license")
        require((item["boundary"] == "shared") == (item["ssr"] == "untested"), f"{name} SSR")
        require(item["boundary"] != "service" or "provider-review" in flags, f"{name} provider")
        if flags - {"native-alternative"}:
            require(item["status"] == "blocked", f"{name} unresolved risk")
        if item["status"] != "trial":
            continue
        fixture = folder / item["fixture"]
        require(item["fixture"] == f"fixtures/{name}.mjs" and fixture.is_file()
                and not fixture.is_symlink(), f"{name} fixture mismatch")
        check_lock(folder, name, meta["version"], item["lock_sha256"], meta["license"])
        require(item["category"] not in trials, "expected one reviewed trial per category")
        trials[item["category"]] = item
    require(set(trials) == set(schema["$defs"]["entry"]["properties"]["category"]["enum"]),
            "missing category trial")
    check_lock(folder, "esbuild", "0.28.2", BUILDER_LOCK, "MIT")
    return trials


def run(cwd, *argv, timeout=90):
    # Don't pass registry tokens, application bindings or Node preload settings into trials.
    env = {"HOME": str(cwd.parent), "PATH": os.environ["PATH"], "CI": "true",
           "TMPDIR": str(cwd.parent), "LANG": "C.UTF-8", "NO_COLOR": "1"}
    if argv[0] == "npm":
        for key in ("https_proxy", "HTTPS_PROXY", "http_proxy", "HTTP_PROXY", "no_proxy", "NO_PROXY",
                    "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE"):
            if key in os.environ:
                env[key] = os.environ[key]
        env["npm_config_fetch_retries"] = "1"
    result = subprocess.run(argv, env=env, cwd=cwd, capture_output=True, text=True,
                            timeout=timeout, stdin=subprocess.DEVNULL)
    if result.returncode:
        raise RuntimeError(f"{argv[0]} {argv[1]} failed in {cwd.name} with exit {result.returncode}")
    return result.stdout.strip()


def install(root, name, version):
    site = root / name
    site.mkdir()
    (site / "package.json").write_text(json.dumps(manifest(name, version)) + "\n")
    shutil.copyfile(HERE / "locks" / f"{name}.json", site / "package-lock.json")
    run(site, "npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund",
        "--registry=https://registry.npmjs.org")
    audit = json.loads(run(site, "npm", "audit", "--json", "--registry=https://registry.npmjs.org"))
    require(audit["metadata"]["vulnerabilities"]["total"] == 0, f"{name} audit failed")
    return site


def browser_smoke(browser, bundle):
    # Provide a synthetic origin for IndexedDB and refuse all real browser connections.
    page = browser.new_page(reduced_motion="reduce", service_workers="block")
    blocked = []
    def respond(route):
        if route.request.url == "https://trial.invalid/":
            route.fulfill(status=200, content_type="text/html", body="<!doctype html><body></body>")
        else:
            blocked.append(route.request.resource_type)
            route.abort()
    try:
        page.route("**/*", respond)
        page.goto("https://trial.invalid/")
        page.add_script_tag(content=bundle.read_text())
        page.wait_for_function("window.trialResult === true", timeout=5000)
        require(not blocked, "unexpected browser requests")
    finally:
        page.close()


def measure(root, compiler, browser, entry):
    name, meta = entry["requested"], entry["registry"]
    site = install(root, name, meta["version"])
    fixture = HERE / entry["fixture"]
    shutil.copyfile(fixture, site / "smoke.mjs")
    node = entry["boundary"] == "node"
    target = "node" if node else "browser"
    result = "process.exitCode = ok === true ? 0 : 1" if node else "window.trialResult = ok"
    initial = "process.exitCode = 1;" if node else ""
    (site / "entry.mjs").write_text(
        'import {smoke} from "./smoke.mjs"; ' + initial + 'Promise.resolve(smoke()).then(ok => { ' + result + ' });\n')
    bundle = site / "probe.js"
    run(site, str(compiler), "entry.mjs", "--bundle", "--minify", "--outfile=probe.js",
        f"--platform={target}", "--metafile=meta.json")
    inputs = json.loads((site / "meta.json").read_bytes())["inputs"]
    require(any(key.startswith(f"node_modules/{name}/") for key in inputs), f"{name} not bundled")
    if node:
        require(run(site, "node", "probe.js", timeout=10) == "", "unexpected Node output")
    else:
        browser_smoke(browser, bundle)
    modules = site / "node_modules"
    return {
        "category": entry["category"], "package": name, "version": meta["version"],
        "license": meta["license"], "runtime": target, "smoke": "passed", "audit_findings": 0,
        "lock_sha256": digest(site / "package-lock.json"), "fixture_sha256": digest(fixture),
        "new_lock_bytes": (site / "package-lock.json").stat().st_size,
        "installed_bytes": sum(f.stat().st_size for f in modules.rglob("*")
                               if f.is_file() and not f.is_symlink()),
        "probe_bytes": bundle.stat().st_size,
        "probe_gzip_bytes": len(gzip.compress(bundle.read_bytes(), mtime=0)),
    }


def execute(selected):
    from playwright.sync_api import sync_playwright
    with TemporaryDirectory(prefix="holon-lab-") as directory, sync_playwright() as playwright:
        root = Path(directory)
        version = run(root, "node", "--version")
        require(version.startswith("v24."), "use Node 24 for the trial")
        build = install(root, "esbuild", "0.28.2")
        compiler = build / "node_modules/.bin/esbuild"
        require(run(build, str(compiler), "--version") == "0.28.2", "unexpected compiler")
        browser = playwright.chromium.launch(
            executable_path=shutil.which("chromium"),
            env={"PATH": os.environ["PATH"], "HOME": str(root), "TMPDIR": str(root)},
        )
        try:
            result = {"platform": [platform.system(), platform.machine()], "node": version,
                      "npm": run(root, "npm", "--version"), "esbuild": "0.28.2",
                      "chromium": browser.version, "results": []}
            for entry in selected:
                print("Checking", entry["requested"], file=sys.stderr, flush=True)
                result["results"].append(measure(root, compiler, browser, entry))
            return result
        finally:
            browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--category", help="restrict the dry run or test to one category")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--index", action="store_true", help="list all decisions for the selected categories")
    mode.add_argument("--run", action="store_true", help="install in temporary directories and test")
    parser.add_argument("--output", type=Path, help="optional new JSON file outside the checkout")
    args = parser.parse_args()
    data = json.loads((ROOT / "catalog/frontend-capabilities.v1.json").read_bytes())
    trials = validate(data)
    if args.category is not None and args.category not in trials:
        parser.error("unknown category")
    if args.output and (args.output.exists() or args.output.is_symlink()
                        or args.output.resolve().is_relative_to(ROOT)):
        parser.error("output must be a new file outside the checkout")
    selected = [v for key, v in sorted(trials.items()) if not args.category or key == args.category]
    if args.index:
        result = {"source": data["source"], "observed": data["observed"], "categories": {
            entry["category"]: [item for item in data["candidates"]
                                if item["category"] == entry["category"]]
            for entry in selected}}
    elif args.run:
        result = execute(selected)
    else:
        result = {"mode": "preview", "builder": "esbuild@0.28.2", "trials": [
            {"category": row["category"], "manifest": manifest(row["resolved"], row["registry"]["version"]),
             "unpacked_bytes": row["registry"]["unpacked_bytes"],
             "lock_bytes": (HERE / "locks" / (row["resolved"] + ".json")).stat().st_size}
            for row in selected]}
    text = json.dumps(result, indent=2) + "\n"
    if args.output:
        with args.output.open("x") as stream:
            stream.write(text)
    else:
        print(text, end="")


if __name__ == "__main__":
    main()
