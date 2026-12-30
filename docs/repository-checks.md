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
