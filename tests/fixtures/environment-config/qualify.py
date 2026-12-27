"""Run the isolated dotenvx comparison and React/Vite bundle proof with local tools."""

import argparse
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile

FIXTURES = Path(__file__).resolve().parent
PROFILE = FIXTURES.parents[2] / "blueprints/environment-config/files"
PINS = {"vite": "8.4.6", "react": "19.2.8", "react-dom": "19.2.8",
        "@vitejs/plugin-react": "6.4.0", "@dotenvx/dotenvx": "2.38.2"}


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def qualify(directory):
    modules = directory / "node_modules"
    for package, pin in PINS.items():
        version = json.loads((modules / package / "package.json").read_text())["version"]
        require(version == pin, f"Expected {package}@{pin}")
    with tempfile.TemporaryDirectory(dir=directory) as tmp:
        root = Path(tmp)
        secret = secrets.token_hex(32)

        def run(command, *, succeed=True, **bindings):
            result = subprocess.run(
                command, cwd=root, capture_output=True,
                env={"PATH": os.environ["PATH"], "HOME": tmp, **bindings}, timeout=60,
            )
            require(secret.encode() not in result.stdout + result.stderr, "Synthetic value leaked")
            require((result.returncode == 0) == succeed, "Unexpected command status")
            if not succeed:
                require(b"service-started" not in result.stdout, "A rejected child ran")
            return result.stdout

        # Vite must ignore even untracked, mode-specific .env files.
        shutil.copytree(FIXTURES / "vite", root, dirs_exist_ok=True)
        shutil.copytree(PROFILE, root, dirs_exist_ok=True)
        (root / ".env.production").write_text(f"VITE_TOKEN={secret}\n")
        vite = ["node", modules / "vite/bin/vite.js", "build"]
        run(vite, VITE_SITE_STAGE="preview")
        bundle = b"".join(path.read_bytes() for path in (root / "dist").rglob("*") if path.is_file())
        require(b"preview" in bundle and secret.encode() not in bundle, "Unsafe public bundle")
        run(vite, succeed=False, VITE_SITE_STAGE="preview", VITE_TOKEN=secret)
        run(vite, succeed=False, VITE_SITE_STAGE="preview", SERVER_TOKEN=secret)
        print("React/Vite public bundle, maps and forbidden inputs passed")

        # Separate synthetic experiment. Never read a user's key file or service.
        (root / ".env.production").unlink()
        cli = ["node", modules / "@dotenvx/dotenvx/src/cli/dotenvx.js"]
        flags = ["--no-armor", "--no-native", "--no-bitwarden", "--no-1password", "-f", ".env"]
        (root / ".env").write_text("SERVER_TOKEN=" + secret + "\n")
        run([*cli, "encrypt", *flags])
        require(secret not in (root / ".env").read_text(), "Encryption did not replace plaintext")
        (root / ".env.keys").rename(root / "isolated.keys")
        probe = [*cli, "run", *flags, "--strict", "--redact"]
        child = ["--", "node", "-e",
                 "console.log('service-started');if(!process.env.SERVER_TOKEN)process.exit(2);"
                 "console.log(process.env.SERVER_TOKEN)"]
        run(probe + child, succeed=False)
        run(probe + child, succeed=False, DOTENV_PRIVATE_KEY=secrets.token_hex(32))
        output = run(probe + ["-fk", "isolated.keys"] + child)
        require(b"service-started" in output, "Missing decrypted probe")
        print("dotenvx encryption, missing and wrong keys, and direct log redaction passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="Isolated directory with pinned node_modules")
    qualify(parser.parse_args().directory.resolve())
