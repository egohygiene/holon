"""Disposable mixed workspace and rollback checks shared by the two trials."""
from pathlib import Path
import json
import os
import shutil


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)


def package(path, name, **data):
    write(path / "package.json", json.dumps({
        "name": name, "private": True, "type": "module", "version": "1.0.0", **data
    }, indent=2) + "\n")


def measure(root: Path, manager, run):
    folder = root / ("workspace-" + manager)
    bun = manager == "bun"
    row = {}
    package(folder, "lab", workspaces=["packages/*"], scripts={"smoke": "node packages/cli/index.mjs"})
    write(folder / "pnpm-workspace.yaml", "packages:\n  - 'packages/*'\n")
    write(folder / "Taskfile.yml", 'version: "3"\ntasks:\n  smoke:\n    cmds:\n      - ' + manager + ' run smoke\n')
    library = folder / "packages/lib"
    package(library, "lab-lib", exports="./greet.cjs", peerDependencies={"lab-peer": "^1"}, devDependencies={"lab-peer": "workspace:*"})
    write(library / "greet.cjs", "module.exports = name => 'hello ' + name\n")
    peer = folder / "packages/peer"
    package(peer, "lab-peer", exports="./index.js")
    write(peer / "index.js", "export default 1\n")
    cli = folder / "packages/cli"
    package(cli, "lab-cli", dependencies={"lab-lib": "workspace:*", "lab-peer": "workspace:*",
                                        "lab-postinstall": "file:../../install-probe"})
    package(folder / "install-probe", "lab-postinstall",
            scripts={"postinstall": "node -e \"require('node:fs').writeFileSync(process.env.PROBE, 'ran')\""})
    write(cli / "index.mjs", """import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import greet from 'lab-lib'
import peer from 'lab-peer'
const server = createServer((req, res) => res.end(greet(String(peer))))
server.listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  const res = await fetch('http://127.0.0.1:' + server.address().port)
  assert.equal(await res.text(), 'hello 1')
} finally { server.close() }
""")
    write(cli / "types.ts", "const n: number = 2\nif (n !== 2) throw Error('bad result')\n")
    write(cli / "error.ts", "const n: number = 1\nthrow new Error(String(n))\n")
    probe = folder / "lifecycle-was-run"
    env = os.environ | {"PROBE": str(probe)}
    install = [manager, "install", "--ignore-scripts"]
    if bun:
        install += ["--linker", "isolated"]
    else:
        install += ["--no-frozen-lockfile"]
    run(folder, row, "install", install, env=env)
    if probe.exists():
        raise RuntimeError("Untrusted lifecycle ran")
    row["lifecycle_suppressed"] = True
    runtime = "bun" if bun else "node"
    run(folder, row, "task", ["task", "smoke"])
    run(folder, row, "server", [runtime, "packages/cli/index.mjs"])
    run(folder, row, "typescript", [runtime, "packages/cli/types.ts"])
    run(folder, row, "mapped_error", [runtime, "--enable-source-maps", "packages/cli/error.ts"],
        required=False, expected_text="error.ts:2")
    return row


def rollback(site, pristine, run):
    """Replace the disposable Bun candidate with its original manifest and frozen graph."""
    row = {}
    shutil.rmtree(site / "node_modules")
    (site / "bun.lock").unlink()
    shutil.copyfile(pristine / "pnpm-lock.yaml", site / "pnpm-lock.yaml")
    shutil.copyfile(pristine / "src/main.tsx", site / "src/main.tsx")
    for name in ("dist", "bundle"):
        shutil.rmtree(site / name, ignore_errors=True)
    run(site, row, "restore", ["pnpm", "install", "--ignore-scripts", "--frozen-lockfile"])
    run(site, row, "check", ["pnpm", "check"])
    return row
