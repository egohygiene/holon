"""Evaluate four presentation approaches in a disposable Holon React/Vite site."""
from __future__ import annotations

import argparse
import gzip
import hashlib
from importlib.metadata import version
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "tools"))

from check_react_vite_fixture import EXAMPLE, SOURCE, materialize_example, write_aether_fixture
from holon_contract import load_json, resolve_manifest
from materialization import build_plan, render_plan, verify_target
from materialization.common import tree_digest

PINS = {
    "@radix-ui/react-collapsible": "1.2.7",
    "@tailwindcss/vite": "4.3.5",
    "axe-core": "4.14.1",
    "daisyui": "5.8.3",
    "tailwindcss": "4.3.5",
}
CLASSES = {
    "owned": ("panel", "button"),
    "radix": ("panel", "button"),
    "tailwind": (
        "mt-[3rem] max-w-[48rem] p-[1.5rem] bg-[var(--identity-color-surface)] "
        "border border-solid border-[color:var(--identity-color-border)] "
        "rounded-[var(--identity-radius-large)]",
        "py-[0.75rem] px-[1rem] bg-[var(--identity-color-accent)] "
        "text-[color:var(--identity-color-accent-ink)] rounded-[var(--identity-radius-small)]",
    ),
    "daisy": ("lab-card", "lab-btn lab-btn-primary"),
}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def replace_once(source, old, new):
    require(source.count(old) == 1, f"Review changed blueprint anchor {old!r}")
    return source.replace(old, new)


def write_overlay(path: Path, arm: str, *, themes=False):
    """Use the actual blueprint inputs. Keep classes behind one local component."""
    panel, button = CLASSES[arm]
    base = ROOT / SOURCE
    (path / "src").mkdir(parents=True)
    package = load_json(base / "package.json")
    package["devDependencies"].update(PINS)
    (path / "package.json").write_text(json.dumps(package, indent=2) + "\n")
    shutil.copyfile(HERE / "trial-lock.yaml", path / "pnpm-lock.yaml")
    app = (base / "src/app.tsx").read_text()
    app = 'import { Disclosure } from "./disclosure";\n\n' + replace_once(
        app, "      </section>", "      </section>\n      <Disclosure />"
    )
    (path / "src/app.tsx").write_text(app)
    component = (HERE / ("radix.tsx" if arm == "radix" else "disclosure.tsx")).read_text()
    component = replace_once(component, 'className="panel"', f'className="{panel}"')
    component = replace_once(component, 'className="button"', f'className="{button}"')
    (path / "src/disclosure.tsx").write_text(component)
    css = ""
    if arm in {"tailwind", "daisy"}:
        config = (base / "vite.config.ts").read_text()
        config = 'import tailwindcss from "@tailwindcss/vite";\n' + replace_once(
            config, "plugins: [react()]", "plugins: [react(), tailwindcss()]"
        )
        (path / "vite.config.ts").write_text(config)
        css = (HERE / f"{arm}.css").read_text()
        if themes:
            css = replace_once(css, "themes: false;", "themes: all;")
    (path / "src/presentation.css").write_text(css + (HERE / "controls.css").read_text())


def switch(site, aether, overlay):
    resolved, errors = resolve_manifest(load_json(ROOT / "catalog/foundation.json"), load_json(ROOT / EXAMPLE))
    require(not errors, errors)
    args = dict(render_source=ROOT / SOURCE, aether_source=aether,
                render_overlays=[overlay] if overlay else [])
    plan, _ = build_plan(resolved, site, **args)
    require(not plan["summary"].get("conflict"), "unresolved generated-file conflict")
    render_plan(plan, site, **args)
    require(not verify_target(site), "managed file drift")
    repeated, _ = build_plan(resolved, site, **args)
    require(set(repeated["summary"]) == {"noop"}, "render was not idempotent")


def trial_env(home, *, registry=False):
    """Keep user npm configuration, preload options and deployment bindings out of the trial."""
    env = {"PATH": os.environ["PATH"], "CI": "true", "LANG": "C.UTF-8", "NO_COLOR": "1",
           "HOME": str(home), "TMPDIR": str(home), "PNPM_HOME": str(home / "pnpm"),
           "XDG_CACHE_HOME": str(home / "cache")}
    if registry:
        for key in ("HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy", "NO_PROXY",
                    "no_proxy", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE"):
            if key in os.environ:
                env[key] = os.environ[key]
    return env


def run(site, *args, warnings=None):
    start = time.monotonic()
    env = trial_env(site.parent, registry=args[0] == "install")
    result = subprocess.run(["pnpm", *args], cwd=site, check=False, timeout=180,
                            stdin=subprocess.DEVNULL, env=env,
                            stderr=subprocess.PIPE if warnings is not None else None, text=True)
    if result.stderr:
        print(result.stderr, end="", file=sys.stderr)
        if "[SOURCEMAP_BROKEN]" in result.stderr:
            warnings.append("SOURCEMAP_BROKEN")
    result.check_returncode()
    return round(1000 * (time.monotonic() - start))


def cost(assets):
    return {kind: {unit: sum(fn(file.read_bytes()) for file in assets.glob(f"*.{kind}"))
                   for unit, fn in (("bytes", len), ("gzip_bytes", lambda b: len(gzip.compress(b, mtime=0))))}
            for kind in ("css", "js")}


def build(site, arm):
    warnings = []
    elapsed = run(site, "run", "build", warnings=warnings)
    assets = site / "dist/assets"
    result = cost(assets)
    css = "\n".join(p.read_text() for p in assets.glob("*.css"))
    require(all(info["bytes"] for info in result.values()), "missing CSS or JavaScript")
    require((".lab-btn" in css) == arm.startswith("daisy"), "unexpected component CSS")
    require(("data-theme" in css) == (arm == "daisy-themes"), "unexpected preset theme selectors")
    for path in assets.glob("*.js.map"):
        sources = load_json(path)["sources"]
        require(not any("axe-core/" in s or "daisyui/" in s for s in sources),
                "test runner or CSS plugin entered production JavaScript")
    return {**result, "build_ms": elapsed, "theme_markers": css.count("data-theme"),
            "source_map_warnings": warnings}


def install(site):
    run(site, "install", "--frozen-lockfile", "--ignore-scripts")
    return sum(p.stat().st_size for p in (site / "node_modules").rglob("*")
               if p.is_file() and not p.is_symlink())


def trial(home, browser, audit=False):
    from inspect_site import exercise

    site, aether = home / "site", home / "aether"
    write_aether_fixture(aether)
    materialize_example(ROOT, site, aether)
    baseline_bytes = install(site)
    build(site, "clean")
    original = tree_digest(site / "dist")
    results = {}
    advisory_counts = None
    for arm in [*CLASSES, "daisy-themes"]:
        print("Trial", arm, flush=True)
        overlay = home / arm
        write_overlay(overlay, "daisy" if arm == "daisy-themes" else arm, themes=arm == "daisy-themes")
        switch(site, aether, overlay)
        if arm == "owned":
            lab_bytes = install(site)
            if audit:
                report = subprocess.run(["pnpm", "audit", "--json"], cwd=site,
                                        env=trial_env(home, registry=True), stdin=subprocess.DEVNULL,
                                        capture_output=True, text=True, timeout=120)
                advisory_counts = json.loads(report.stdout)["metadata"]["vulnerabilities"]
                report.check_returncode()
        run(site, "run", "typecheck")
        results[arm] = build(site, arm)
        if arm != "daisy-themes":
            results[arm]["accessibility"] = exercise(site, browser)
    switch(site, aether, None)
    for path in ("src/disclosure.tsx", "src/presentation.css"):
        require(not (site / path).exists(), f"stale trial file {path}")
    shutil.rmtree(site / "node_modules")
    install(site)
    require(all(not (site / "node_modules" / package).exists() for package in PINS), "trial dependency retained")
    run(site, "check")
    require(original == tree_digest(site / "dist"), "baseline output changed after removal")
    return {
        "blueprint": load_json(ROOT / SOURCE.parent / "blueprint.json")["version"],
        "blueprint_source_sha256": tree_digest(ROOT / SOURCE),
        "python": platform.python_version(), "playwright": version("playwright"),
        "pnpm_audit": advisory_counts,
        "tools": {name: subprocess.check_output([name, "--version"], cwd=site,
                                                env=trial_env(home), text=True).strip()
                  for name in ("node", "pnpm")},
        "chromium": browser.version, "platform": [platform.system(), platform.machine()],
        "packages": PINS, "lab_lock_sha256": hashlib.sha256((HERE / "trial-lock.yaml").read_bytes()).hexdigest(),
        "baseline_installed_bytes": baseline_bytes, "lab_installed_bytes": lab_bytes,
        "baseline_and_restored_dist_sha256": original, "variants": results,
    }


def main():
    from playwright.sync_api import sync_playwright

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="new file for local measurements")
    parser.add_argument("--audit", action="store_true", help="query the registry for lab advisories")
    parser.add_argument("--chromium", default=shutil.which("chromium"))
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as directory, sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chromium,
                                             env=trial_env(Path(directory)))
        try:
            result = trial(Path(directory), browser, audit=args.audit)
        finally:
            browser.close()
    with args.output.open("x") as out:
        json.dump(result, out, indent=2)
        out.write("\n")


if __name__ == "__main__":
    main()
