# WebMCP experiment for public site variants

**Decision for [Holon #9](https://github.com/egohygiene/holon/issues/9).**
Keep executable browser tools out of the standard React/Vite pack. A small
read-only prototype works against the pinned draft contract in isolation.
Browser versions, provider guarantees and actor consent still need qualification.
The ordinary site and [public documentation](public-markdown.md) remain independent.

## Compatibility review

- [Hygiene 1.0.0-alpha.5](https://github.com/egohygiene/hygiene/blob/ae804ceae733d8db58889ccdc7656e9f54308016/docs/ecosystem/AGENT_READY_WEB.md#guarded-browser-capabilities)
  is proposed. Its optional `webmcp-tools` mechanism targets `document.modelContext`.
  The [September draft](https://github.com/webmachinelearning/webmcp/blob/16861c67947e1c675eed65e05950ae80bacb11fe/index.bs)
  supplies the pinned registration, callback and `tools` Permissions Policy
  contract for this experiment. A Community Group draft can change.
- The [later draft](https://github.com/webmachinelearning/webmcp/blob/33c77fa7c2a20c1fec95dfae0eb287041d5b7980/index.bs)
  uses `window.toolManager`, nested natural-language properties, native output
  schemas, `ToolSource` and a different composition policy. Reject incompatible
  environments. Never guess the version from a method name or silently switch
  to the newer API. A consumer must verify its exact implementation separately.
- [MCP-B](https://github.com/WebMCP-org/npm-packages/tree/ee1a4bb08b22425912b0cf4e0c5e61e299bc7f99/packages)
  is an independent experimental bridge. At this source revision,
  [@mcp-b/webmcp-polyfill 7.1.2](https://github.com/WebMCP-org/npm-packages/blob/ee1a4bb08b22425912b0cf4e0c5e61e299bc7f99/packages/webmcp-polyfill/README.md)
  is deprecated and wraps the upstream polyfill with declarative forms.
  Automatic form exposure is inappropriate for this single allowlisted lookup.
  [@mcp-b/webmcp-ts-sdk 7.1.2](https://github.com/WebMCP-org/npm-packages/blob/ee1a4bb08b22425912b0cf4e0c5e61e299bc7f99/packages/webmcp-ts-sdk/README.md)
  adds server and transport integration that the fixture does not need.
  This source review installs neither package and makes no interoperability claim.

## What one grant permits

The [framework-neutral contract](../experiments/webmcp/landing.mjs) binds
`holon_demo_landing_v1` to `https://holon.test`, an isolated test origin.
Input `{"variant":"generic"}` returns `{"landing":"site-react-vite"}`.
The only other choice is `launchkit`, returning `landing-launchkit`.
These are public [blueprint identifiers](../blueprints/site-suite/blueprint.json).
There are no application effects, account reads, document queries, links,
commerce actions or free-text instructions. Security accounting belongs
to the provider. The human site needs no tool, login or permission to
display the same facts.

The two versioned JSON Schemas use a closed, single-string enum. Runtime
checks enforce that exact subset on input and output. A test verifies SHA-256
of each compact UTF-8 `JSON.stringify` representation. The pinned draft
accepts only the input schema at registration. Retain the output contract
and both digests with the reviewed implementation revision. A breaking
change to input, output, permissions or effects requires a new major and
fresh review. No arbitrary handler or generic schema compiler is exposed.

## Provider boundary

[Registration](../experiments/webmcp/register.mjs) requires a trusted grant.
Applications own the authority service. Only tests supply a fake. No grant
means no discovery or execution. Never deserialize grants from tool arguments,
query parameters, markup, local storage or an extension.

1. Show the exact operation, public inputs and results, absence of site
   changes, one-use limit, expiry, accounting and a visible cancel control.
   Obtain affirmative human consent. Bind the actor and secure origin to
   this capability and both contract digests. Enforce an isolated top-level
   document, `Permissions-Policy: tools=(self)`, trusted scripts and no
   untrusted same-origin siblings. Same-origin exposure includes other
   same-origin documents. The draft supplies no trustworthy caller identity.
2. Issue a short-lived grant with matching `id`, `protocol`, `consent: true`,
   integer epoch-millisecond `expires` within 60 seconds, and a `revoked`
   AbortSignal. Supply synchronous `current(capability)` to check consent,
   lease, implementation pin and exact document on every use. Abort on
   withdrawal, account or route change. This gate cannot replace a server.
3. The asynchronous `consume(capability, signal)` must revalidate authority
   server-side on each valid call. Authenticate where required and atomically
   claim a single-use nonce bound to actor, origin, action and expiry. Enforce
   one invocation per grant and a server limit of one grant per actor, origin
   and capability per minute across tabs. Reject replay, stale contracts or
   unavailable enforcement. Return literal `true` only after recording the
   decision. Keep credentials, nonce and request correlation outside the tool.
4. Require a tamper-evident audit sink. Preserve the bound pseudonymous actor,
   origin, capability version, implementation and schema digests, consent,
   decision, time, correlation and final disposition. The asynchronous
   `record({status, elapsedMs}, signal)` must acknowledge storage with
   literal `true` before releasing output. Record invalid requests as denied.
   `ready` describes a validated result awaiting delivery. Reconcile interrupted
   operations and missing acknowledgments server-side as unconfirmed.
   Never log raw input, outputs, server errors or credentials.

Both async methods must honor cancellation. The adapter stops waiting after
1.5 seconds per registration or invocation. It spends the handle before
awaiting a decision. Revocation interrupts in-flight work and aborts the
registration signal. Visibility loss, page exit, unmount, expiry, completion
or rejection withdraw this tool alone. Failures return a disabled handle or
reject with `holon_tool_unavailable`. Never retry automatically. Keep the
ordinary UI available. A new attempt requires a new human decision. An audit
entry may persist after cancellation.

## Integration and threat review

[LandingTool](../experiments/webmcp/LandingTool.mjs) is a React effect for a
disposable Vite fixture. Render `<LandingTool grant={grant} />` alongside
the human controls only in an explicitly selected experiment. Keep the
grant stable across renders, initially null. On cancellation revoke it
and clear the prop. The effect owns cleanup, renders nothing and requires
no shared provider or `useWebMCP()` hook. Exclude the entire experiment
from ordinary builds. Consumers retain ownership of application tools.

| Threat | Boundary |
| --- | --- |
| Prompt injection or hostile page content | Fixed metadata and output enums, no DOM reads, no output treated as instructions. Read-only hints grant no permission. |
| Secret disclosure or state mutation | Closed input, no selectors, actions, token fields or passthrough, no provider details in errors. Sensitive and state-changing tools are out of scope. |
| Untrusted origin, frame or client | Exact active secure document, no delegated origins, applicable policy checked at registration and invocation. No fallback bridge. |
| Stale registration or repeated calls | Single-use guard, cancellation, expiry and mandatory server replay and rate controls. |
| Same-origin script compromise | Page JavaScript cannot isolate hostile scripts. Block exposure without a trusted isolated origin and independently enforced authority. |

## Verify locally

Run `node --test tests/javascript/webmcp.test.mjs` or `npm test`. The
[tests](../tests/javascript/webmcp.test.mjs) simulate discovery, invocation,
cancellation, stale or blocked contexts, concurrent calls, lease replay,
schema integrity, audit failure and provider timeout. No credentials,
network, browser extension or hosted runner are required.

Before any real exposure, reconcile the protocol with Hygiene, qualify a
pinned browser and provider, and verify the server and audit guarantees
above. In an isolated compatible session inspect
`await document.modelContext.getTools()` in DevTools before and after an
explicit grant. Confirm the tool disappears after one use or cancel,
including in React Strict Mode. Verify the human page still works with
no API and with policy disabled. Never grant an extension broad site access
for this check. Record redacted evidence under [#116](https://github.com/egohygiene/holon/issues/116).
