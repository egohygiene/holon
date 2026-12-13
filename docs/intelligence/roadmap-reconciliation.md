# Roadmap external dependencies — explicit review proposal

Exact Holon7de fails `EGO-INTEL-LINK-001`: HOL-Q06 declares dependencies on
HOL-Q03, HYG-Q06 and IDN-Q06. The last two are foreign steps, not missing local
steps. Their intended owners are Hygiene's roadmap-contract step and Identity's
roadmap visual-token step. The source edges and HOL-Q06 state remain unchanged.

Minimal safe reconciliation preserves all three dependencies and declares the
foreign identities through an owner-supported exact source mapping, rather than
adding fictitious local steps or deleting the edges. Review these immutable
public sources and their literal authored states first:

- [Hygiene HYG-Q06](https://github.com/egohygiene/hygiene/blob/ff4abbb19da40e73aeb0a83a9b0b904ef6faabed/ROADMAP.md#L314)
- [Identity IDN-Q06](https://github.com/egohygiene/identity/blob/538fe98bc0136812db25a04bcb8b8296dd2bf75b/ROADMAP.md#L338)

EgoLint already exposes `roadmap.known-external-steps`, but the selected Relay
source adapter builds its own closed validator policy and cannot yet consume a
consumer's external-step declaration. Its projection must also retain foreign
edge/source identities honestly. Merely adding a consumer policy list or
rewriting short IDs to qualified strings would not establish native source
admission. This requires a bounded shared adapter contract/receipt change under
Relay #112/#113, with exact public source pins and negative unknown/mismatched
reference controls, before a consumer configuration can opt into it. It is not
permission to accept arbitrary external graph targets or read private sources.

The new ordinary profile therefore leaves Roadmap uncollected; selecting the
Roadmap input still fails closed. Native Work/Health/Journey/Releases and declared
Dependencies remain locally qualified. No foreign step is promoted to complete,
no historical authoring clock is refreshed and no shared collector is copied
into Holon. Recollect the actual reviewed source after the proper owner mapping
is implemented; do not relabel this base canary as a populated-roadmap success.

## Current owner recheck — 2026-12-13

The actual current candidate `c1dcfb4510fa9cc5caecb5150854394a5904d0f4`
with immutable Relay936 still fails exactly the two foreign target references.
The [current qualification](native-upgrade-2026-12-13.json) preserves that denial;
Roadmap stays explicitly disabled. The bounded shared-owner proposal above
remains the next repair seam. Its reviewed contract must bind public repository,
full source revision, literal step ID and source digest before permitting either
foreign edge, reject unknown/mismatched targets, and retain both original
intent clocks and foreign endpoint/source identities in the projection. Merely
passing a validator allowlist still supplies no admitted foreign evidence.
This checkpoint changes no HOL-Q06 edge/state, foreign lifecycle, hosting intent
or human disposition.
