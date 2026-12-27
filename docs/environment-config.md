# Scoped environment configuration v1

Use this opt-in profile to check application inputs before a build or service
starts. All values come from the caller. Holon emits a closed schema and checks,
without example credentials, generated keys or automatic workflow changes.

1. Add `environment-config` to `capabilities.include` in a consumer manifest.
   See [developer profiles](developer-profiles.md) and the
   [combined example](../examples/developer-profiles.manifest.json).
2. Review and render the profile. It owns only `.config/holon/environment/`.
3. From the consumer root, run one of these checks with Node 24 and Git.

```sh
node .config/holon/environment/check.mjs index
VITE_SITE_STAGE=preview node .config/holon/environment/check.mjs client
TEST_FIXTURE=synthetic node .config/holon/environment/check.mjs test
# Run inside the service process environment after the secret store injects SERVER_TOKEN.
node .config/holon/environment/check.mjs service
```

Task users can run the same checks with
`task --taskfile .config/holon/environment/Taskfile.yml index`, substituting
`client`, `service` or `test`. Run `index` before a commit and in a clean checkout.
It rejects tracked `.env` and `.env.*` paths, including examples, and staged
text lines beginning with literal shell assignments to the declared secret or
dotenvx private key. It only inspects the current Git index. Ignore untracked
environment files in Git and container contexts. Keep a full secret scanner for
other formats, binaries, artifacts and history.

## One scope per process

[The schema](../blueprints/environment-config/files/.config/holon/environment/schema.v1.json)
contains names, shapes and scopes only. Never put resolved values in a manifest,
Task variable, command argument, issue, test snapshot or deployment declaration.

| Name | Scope | Source and meaning |
| --- | --- | --- |
| `VITE_SITE_STAGE` | client, required | Reviewed public build input. Choose `development`, `preview` or `production`. |
| `APP_LOCAL_PORT` | service, optional | Non-secret developer port from 1 to 9999. |
| `SERVER_TOKEN` | service, required | Runtime secret from an external store. The sample contract accepts 16–512 URL-safe characters. Shape validation cannot authenticate a credential. |
| `RUNTIME_INSTANCE` | service, optional | Generated instance slug from the runtime. |
| `PROVIDER_REGION` | service, optional | Provider binding such as `us-east-1`. |
| `TEST_FIXTURE` | test, required | Only the literal `synthetic`. |

The Node-only `check(scope)` API examines the reserved prefixes in
[profile.mjs](../blueprints/environment-config/files/.config/holon/environment/profile.mjs).
Unknown names under those prefixes and cross-scope values fail closed.
Unrelated OS variables such as `PATH` stay outside the contract. Pass
`check(scope, record)` a complete scoped input object to reject **all** undeclared
names. The checker returns no credentials and its diagnostics omit names and
values. Explicitly validate any new schema rules against the Node implementation
and JSON Schema tests before extending this profile.

### React and static builds

In the trusted Node-side Vite config, import the adapter and spread its options
last. Keep the existing base path, plugins and other settings.

```ts
import { viteEnvironment } from "./.config/holon/environment/profile.mjs";

export default defineConfig({
  plugins: [react()],
  ...viteEnvironment(),
});
```

The adapter disables Vite's automatic dotenv and prefix loading. It defines
only `import.meta.env.VITE_SITE_STAGE`. The generic blueprint remains unchanged
until a consumer wires this adapter. Never import the Node module in browser
code or add a plugin that exports the process environment. Give the build job
only public inputs. Hostile plugins or application code can still read the
process they run in. Check source maps alongside assets. Static publishing
cannot protect runtime secrets.

### Runtime and CI inventory

| Boundary | Configuration path |
| --- | --- |
| Node CLI, server, local service | Inject from a per-project store. Call `check("service")` before work. Never log environment objects, error payloads or auth headers. |
| Python and Rust | Validate the same scoped record against the schema, or run the Node preflight in the same injected environment. Read runtime values via `os.environ` or `std::env`. Avoid build-time embedding. |
| Containers | Use runtime injection or an orchestrator-mounted secret. Exclude keys from build contexts, Dockerfile ARG/ENV, image layers, caches, diagnostics and artifacts. |
| Dev Containers | Give only the trusted service process short-lived access via the developer's local secret agent. Avoid checked-in environment values, automatic forwarding and shared keys. |
| GitHub Actions | Protect a trusted environment and branch. Bind a native secret only to the service step, separate from install and build. Deny untrusted PRs. Disable tracing and credential persistence. See the [inert workflow fixture](../tests/fixtures/environment-config/actions.yml). |
| Production | Keep [service-backed deployment](deployment-profiles.md) references separate from runtime values. Resolve provider bindings on startup, with no decryption step in the build. |

### Lifecycle and rollback

- **Onboard** by granting a named principal least-privilege access to one
  environment. Run the test scope first and verify the service readiness signal.
- **Rotate** by issuing a new secret, updating the binding, restarting and
  verifying readiness, then revoking the previous version. Offboard by revoking
  identity grants, sessions and local access, rotating shared exposure and
  checking audit events.
- **Recover** using a tested, access-controlled backup or reissue from the
  provider. Keep any separate recovery keys outside the source, image and
  backup with independent custodians. Exercise recovery with synthetic data.
- **If exposed**, revoke immediately, stop affected builds, invalidate caches,
  purge affected artifacts and logs according to incident policy, rotate
  dependencies and review access. Deleting a file alone cannot undo exposure.
- **Migrate** from a trusted legacy store directly into per-environment native
  bindings. Verify the replacement with the old adapter disabled. Retire old
  encrypted files and keys after the recovery window. Never commit decrypted
  files. For rollback, remove adapter imports and task references, retain the
  native bindings, review the Holon rollback and test service readiness again.
  Do not restore revoked credentials.

## Verification

Run the offline tests with the repository test requirements, Node 24 and Git.
The Actions fixture is syntax-checked and its commands run locally against a
synthetic binding. A hosted environment or secret is unnecessary.

```sh
python3 -m unittest tests.test_environment_config -v
actionlint tests/fixtures/environment-config/actions.yml
```

To repeat the [ADR-0014](../DECISIONS.md#adr-0014-keep-application-bindings-native-and-opt-in-to-scoped-checks)
comparison in an isolated scratch directory, install the exact trial versions.
Only this optional trial uses dotenvx. It creates ephemeral synthetic data and
disables native stores and remote credential integrations.

```sh
scratch=$(mktemp -d)
npm install --prefix "$scratch" --ignore-scripts --no-audit --no-fund --save-exact \
  vite@8.4.6 @vitejs/plugin-react@6.4.0 react@19.2.8 react-dom@19.2.8 @dotenvx/dotenvx@2.38.2
python3 tests/fixtures/environment-config/qualify.py "$scratch"
```

On Linux with Node 24.19.0, the React production bundle and maps contained the
public stage and excluded a synthetic value in a mode file. The client rejected
both public-prefix leakage and a service credential. The dotenvx strict trial
refused missing and wrong keys before starting the child, and redacted a direct
print with the right key. This does not guarantee redaction of transformed
values or arbitrary application logging. Task 3.54.0 and actionlint 1.7.12
were exercised locally. Hosted approval and cloud secret delivery remain
consumer checks. Realm owns provisioning. Relay can reuse the step isolation,
and EgoLint can enforce the index check alongside its secret scanning.
