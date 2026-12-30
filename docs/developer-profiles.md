# Choose developer profiles

Add just the capabilities you will use. All four are independent and optional
on every repository class. Leaving them out of a new manifest costs nothing.

| Capability v1.0.0 | Files owned by Holon | Consumer action |
| --- | --- | --- |
| [environment-config](environment-config.md) | Five files in `.config/holon/environment/` | Validate one scope at a time. Inject private values at runtime. |
| [local-hooks](local-hooks.md) | `lefthook.json` and two files in `.config/holon/hooks/` | Review commands and explicitly install local Git launchers. |
| [repository-checks](repository-checks.md) | Two files in `.config/holon/repository-checks/` | Compare local conventions and inspect effective Git ignores on demand. |
| [structured-logging](structured-logging.md) | Five files in `packages/structured-logging/` | Wire the browser or server entry point only where needed. |

Rendering copies reviewed files from the same pinned Holon checkout. It never
runs installation scripts, edits Git settings, fetches secrets or activates a
telemetry sink. The [catalog](../catalog/foundation.json) records the literal
output lists. The generic plan binds each file to its profile version and hash.

## Preview in a new directory

The [example](../examples/developer-profiles.manifest.json) illustrates all
four together. Its placeholder pins and zero Realm digest are for source
tests only. For an actual consumer use its repository ID and approved pins.
For example, a tool that needs validation alone can use this selection.

```json
"capabilities": { "include": ["environment-config"], "exclude": [] }
```

To try the entire example with synthetic Aether inputs from a Holon checkout,
use a fresh directory and inspect the plan before rendering.

```sh
work=$(mktemp -d)
PYTHONPATH=tools python3 -c 'import sys, pathlib
from check_react_vite_fixture import write_aether_fixture
write_aether_fixture(pathlib.Path(sys.argv[1]))' "$work/aether"
python3 tools/holon_materialize.py plan \
  --manifest examples/developer-profiles.manifest.json \
  --aether-source "$work/aether" --target "$work/consumer" --output "$work/plan.json"
python3 -m json.tool "$work/plan.json"
```

```sh
python3 tools/holon_materialize.py render --plan "$work/plan.json" \
  --aether-source "$work/aether" --target "$work/consumer"
python3 tools/holon_materialize.py verify --target "$work/consumer"
```

## Upgrade or remove

- Edit the **existing full manifest**. Retain all other capabilities and pass
  the original `--render-source`, every `--render-overlay` in order and the
  matching `--aether-source` to both plan and render. A plan describes the
  complete target. Omitting other packs can delete their managed outputs.
  For a generic site see the [React/Vite plan](react-vite-blueprint.md).
  The dedicated site-suite and orientation commands have narrower ownership.
- Stop on conflicts, modifications, unexpected deletes or a different
  repository ID. Keep local changes in consumer code or documented overlays.
  Back up work, review byte changes and keep the ownership and recovery records.
- Disconnect imports, scripts and provider bindings separately. **Before
  removing or rolling back installed hooks**, run
  `python3 .config/holon/hooks/lifecycle.py uninstall` at the consumer root.
  Removal and rollback check for managed launchers in an ordinary checkout.
  Git launchers live outside the engine's ownership. Check other workstations too.
- Remove the capability and repeat plan, review, render and verify. To undo
  the most recent render, use
  `python3 tools/holon_materialize.py rollback --target "$work/consumer"`.
  Rollback checks managed content and restores the prior state. Reinstall
  only the integrations appropriate for that restored version.

## Local checks

```sh
python3 -m unittest discover -s tests -p test_developer_profiles.py
python3 tools/check_react_vite_fixture.py --developer-profiles
```

The first command exercises all sixteen combinations offline. The second needs
the [pinned frontend tools](frontend-toolchain.md) and registry access. It checks
a combined consumer through production build, preview and repeat build.
Each profile guide covers its own runtime tests.
