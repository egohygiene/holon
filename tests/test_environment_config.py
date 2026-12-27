"""Exercise the deployable profile in disposable repositories with synthetic bindings."""

import json
import os
from pathlib import Path
import secrets
import shlex
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
FILES = ROOT / "blueprints/environment-config/files"
FIXTURES = ROOT / "tests/fixtures/environment-config"
PROFILE = Path(".config/holon/environment")
CHECK = ["node", str(PROFILE / "check.mjs")]


class EnvironmentConfigTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.repo = Path(directory.name)
        shutil.copytree(FILES, self.repo, dirs_exist_ok=True)
        self.canary = secrets.token_hex(20)
        self.run_tool(["git", "init", "-q"])
        self.run_tool(["git", "add", "."])

    def run_tool(self, command, ok=True, **bindings):
        result = subprocess.run(
            command, cwd=self.repo, capture_output=True, text=True,
            env={"PATH": os.environ["PATH"], "HOME": str(self.repo), **bindings},
            timeout=20,
        )
        if self.canary in result.stdout + result.stderr:
            self.fail("The command disclosed a synthetic binding.")
        self.assertEqual(result.returncode == 0, ok)
        return result.stdout.strip()

    def test_public_build_has_one_required_enumerated_input(self):
        self.run_tool(CHECK + ["client"], VITE_SITE_STAGE="preview")
        for values in [
            {}, {"VITE_SITE_STAGE": self.canary}, {"VITE_SITE_STAGE": "production\n"},
            {"VITE_SITE_STAGE": "preview", "SERVER_TOKEN": self.canary},
            {"VITE_SITE_STAGE": "preview", "DOTENV_PRIVATE_KEY": self.canary},
            {"VITE_SITE_STAGE": "preview", "TEST_FIXTURE": "synthetic"},
        ]:
            self.run_tool(CHECK + ["client"], ok=False, **values)
        for prefix in ["VITE_", "PUBLIC_", "NEXT_PUBLIC_", "REACT_APP_", "EXPO_PUBLIC_", "vite_"]:
            self.run_tool(CHECK + ["client"], ok=False, VITE_SITE_STAGE="preview",
                          **{prefix + "SECRET": self.canary})

    def test_service_and_synthetic_test_scopes_are_disjoint(self):
        self.run_tool(CHECK + ["service"], SERVER_TOKEN=self.canary, APP_LOCAL_PORT="3000",
                      RUNTIME_INSTANCE="worker-1", PROVIDER_REGION="us-east-1")
        self.run_tool(CHECK + ["test"], TEST_FIXTURE="synthetic")
        self.run_tool(CHECK + ["test"], ok=False, TEST_FIXTURE="synthetic", SERVER_TOKEN=self.canary)
        self.run_tool(CHECK + ["service"], ok=False, SERVER_TOKEN="short")
        for name in ["PROVIDER_REGION", "APP_LOCAL_PORT", "RUNTIME_INSTANCE", "APP_UNDECLARED"]:
            self.run_tool(CHECK + ["service"], ok=False, SERVER_TOKEN=self.canary, **{name: "!"})
        self.run_tool(CHECK + ["unknown"], ok=False)
        self.run_tool(CHECK + ["service", "extra"], ok=False, SERVER_TOKEN=self.canary)

    def test_schema_and_runtime_match_for_scoped_records(self):
        from jsonschema import Draft202012Validator

        schema = json.loads((FILES / PROFILE / "schema.v1.json").read_text())
        Draft202012Validator.check_schema(schema)
        validate = Draft202012Validator(schema)
        # The explicit API takes a closed record, unlike OS projection.
        script = """
          import { check } from './.config/holon/environment/profile.mjs';
          const inputs = JSON.parse(process.env.INPUT);
          for (const target of ["service", "client", "test"]) {
            try { check(target, inputs); process.exit(0); } catch {}
          }
          process.exit(1);
        """
        for record in [
            {"SERVER_TOKEN": self.canary}, {"VITE_SITE_STAGE": "development"},
            {"TEST_FIXTURE": "synthetic"}, {"TEST_FIXTURE": self.canary},
            {"SERVER_TOKEN": self.canary, "UNKNOWN": self.canary},
            {"SERVER_TOKEN": self.canary, "TEST_FIXTURE": "synthetic"},
            {"VITE_SITE_STAGE": ["preview"]}, {"SERVER_TOKEN": 123}, {},
        ]:
            self.run_tool(["node", "--input-type=module", "-e", script],
                          ok=validate.is_valid(record), INPUT=json.dumps(record))

    def test_service_anchors_match_absolute_end_in_schema_and_node(self):
        from jsonschema import Draft202012Validator

        schema = json.loads((FILES / PROFILE / "schema.v1.json").read_text())
        validate = Draft202012Validator(schema)
        valid = {"SERVER_TOKEN": self.canary, "APP_LOCAL_PORT": "8080",
                 "RUNTIME_INSTANCE": "worker-1", "PROVIDER_REGION": "us-east-1"}
        self.assertTrue(validate.is_valid(valid))
        self.run_tool(CHECK + ["service"], **valid)
        # Python's $ can match before a final LF. Test rejection independently
        # in both consumers so two permissive validators cannot pass by agreement.
        for name, value in valid.items():
            for suffix in ["\n", "\r\n", "\u2028"]:
                with self.subTest(name=name, suffix=repr(suffix)):
                    record = {**valid, name: value + suffix}
                    self.assertFalse(validate.is_valid(record))
                    self.run_tool(CHECK + ["service"], ok=False, **record)

    def test_rejected_combinations_do_not_echo_unknown_names_or_values(self):
        for scope, declared in [
            ("client", {"VITE_SITE_STAGE": "preview"}),
            ("service", {"SERVER_TOKEN": self.canary}),
            ("test", {"TEST_FIXTURE": "synthetic"}),
        ]:
            with self.subTest(scope=scope):
                self.run_tool(CHECK + [scope], ok=False, **declared,
                              **{"APP_" + self.canary: self.canary})
                self.run_tool(CHECK + [scope], ok=False, **declared,
                              DOTENV_PRIVATE_KEY=self.canary, VITE_SECRET=self.canary)

    def test_git_index_blocks_tracked_files_and_staged_plaintext(self):
        self.run_tool(CHECK + ["index"])
        for filename, data in [
            (".env.production", "OTHER=" + self.canary),
            (".env.keys", self.canary),
            ("nested/local.sh", "export SERVER_TOKEN=" + self.canary),
            ("keys", "DOTENV_PRIVATE_KEY_TEST=" + self.canary),
        ]:
            path = self.repo / filename
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(data)
            self.run_tool(["git", "add", filename])
            path.write_text("clean working copy")
            self.run_tool(CHECK + ["index"], ok=False)
            self.run_tool(["git", "rm", "--cached", "-f", filename])
        self.run_tool(CHECK + ["index"])

    def test_service_native_injection_survives_profile_removal(self):
        shutil.copyfile(FIXTURES / "service.mjs", self.repo / "service.mjs")
        self.run_tool(["node", "service.mjs"], ok=False)
        ready = self.run_tool(["node", "service.mjs"], SERVER_TOKEN=self.canary)
        self.assertEqual(ready, "ready")
        shutil.rmtree(self.repo / PROFILE)
        native = ["node", "-e", "if(!process.env.SERVER_TOKEN)process.exit(1);console.log('ready')"]
        self.assertEqual(self.run_tool(native, SERVER_TOKEN=self.canary), ready)

    def test_actions_fixture_uses_only_a_step_scoped_native_secret(self):
        # Exercise each literal run command offline. No provider, checkout or secret access.
        source = (FIXTURES / "actions.yml").read_text()
        self.assertNotIn("DOTENV", source)
        self.assertEqual(source.count("${{ secrets."), 1)
        self.assertIn("SERVER_TOKEN: ${{ secrets.SERVER_TOKEN }}", source)
        commands = [shlex.split(line.split("- run: ", 1)[1])
                    for line in source.splitlines() if line.startswith("      - run: ")]
        self.assertEqual(commands, [CHECK + [scope] for scope in ["index", "client", "service"]])
        self.run_tool(commands[0])
        self.run_tool(commands[1], VITE_SITE_STAGE="preview")
        self.run_tool(commands[2], SERVER_TOKEN=self.canary)
        self.run_tool(commands[2], ok=False, SERVER_TOKEN="")
