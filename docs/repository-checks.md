# Review commit conventions and Git ignores

Add `repository-checks` to the [optional capabilities](developer-profiles.md)
of a library, tool, product or publication. Render and verify the plan first.
Two [profile files](../blueprints/repository-checks/files/.config/holon/repository-checks/)
give an existing consumer a read-only comparison before adoption. Nothing
installs hooks, fetches dependencies or replaces consumer configuration.
Removing the capability follows ordinary plan, render and rollback.

## Commit history

Use Node 24 with reviewed local JSON files. The
[contract](../blueprints/repository-checks/files/.config/holon/repository-checks/contract.json)
selects the same [proposed policy](https://github.com/egohygiene/hygiene/blob/ff4abbb19da40e73aeb0a83a9b0b904ef6faabed/catalog/change-history-policy.json)
as the [EgoLint adapters](https://github.com/egohygiene/egolint/tree/caab2b743a8d7b9fa4818c7fa4a52a3a7a296064/integrations/change-history).
Point the first argument after `history` at that policy file. The CLI checks
its exact SHA-256 before parsing. Run at the consumer root.

```sh
node .config/holon/repository-checks/review.cjs history \
  "$HYGIENE/catalog/change-history-policy.json" \
  "$LOCAL_CONVENTIONS" release-please-config.json
```

The local JSON input declares a `releaseTitle` template and ordered `types`.
Each type supplies `type`, `emoji`, `semver`, `section` and a boolean `hidden`.
The review compares the type intersection, mapping differences and local-only
types. It checks whether Release Please's title template and ordered changelog
sections match the local declaration. It never calculates or publishes a version.

For a new consumer, review scopes, aliases and breaking changes with the owner.
Select the pinned EgoLint Commitizen and Commitlint adapters for authoring
and observation. Point agent instructions at the same source. Compare the PR
title and new commit range in read-only CI with quotes and environment-bound
event values. Keep local policy checks active while Hygiene is in observation.
A mismatch such as a revert that needs review is a decision for the maintainer.
Preserve published history, branch controls and the existing release owner.

## Ignore coverage

```sh
node .config/holon/repository-checks/review.cjs ignores
```

Use a trusted worktree root. Git evaluates nested, local and global exclusions.
The two counts distinguish ignored untracked files from index entries matching
ignore rules. The only paths reported are built-in probes. The tool never
opens ignored payloads or emits private file names or rules. Missing paths
can still be probed. No single worktree can qualify another machine's caches.

Inspect surprising paths privately with `git check-ignore -v --no-index`.
Before and after a proposed change, compare the same populated checkout.
Use [Empathy composition and Holon planning](gitignore-materialization.md)
for managed rules and [EgoLint](https://github.com/egohygiene/egolint/blob/caab2b743a8d7b9fa4818c7fa4a52a3a7a296064/docs/repository-gitignore.md)
for semantic checks. Review lint exclusions separately. Never silence a finding
by excluding an entire first-party workspace.

Both commands return 0 for a completed observation, even with differences.
Exit 2 means the review could not run, including malformed input, wrong policy
digest or a Git listing exceeding 64 MiB. Test from the Holon root with
`node --test tests/javascript/repository-checks.test.mjs`.

## Exercise a disposable consumer

From the Holon root with Python 3.12, Git, Node 24 and a local Hygiene
checkout at the policy revision above, set `HYGIENE` to its absolute path
and run

```sh
python3 -B tools/check_repository_checks_fixture.py --hygiene-source "$HYGIENE"
```

The [fixture](../tools/check_repository_checks_fixture.py) selects only
`repository-checks` among the optional developer profiles and uses the same
synthetic Aether projection as the other developer profile tests. It creates
its own temporary Git worktree with a staged file, root and nested ignore
rules, an exclusion in Git metadata and a consumer-owned release configuration.
It never runs against a supplied consumer or installs a hook.

A successful run verifies the repeated plan is a no-op. Both **rendered**
commands must preserve the worktree, Git index and Holon state. The history
review checks one shared type against the exact policy bytes and rejects a
changed copy. The ignore review expects two untracked matches, one tracked
match and a hidden source probe. The fixture refuses removal with a local
edit, restores the sample bytes, checks that removal deletes only the two
profile outputs and rolls both renders back. Recovery backups remain inside
the temporary directory until cleanup. A failed check exits nonzero.

This exercises a local toolchain and synthetic data. It provides no evidence
about another machine's ignore configuration, the actual consumer's release
rules, a live hook installation or approval of the proposed policy.
