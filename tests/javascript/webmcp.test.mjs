import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { capability, lookup } from "../../experiments/webmcp/landing.mjs";
import { mountLanding } from "../../experiments/webmcp/register.mjs";

const unavailable = /^holon_tool_unavailable$/;
const deny = (promise) => assert.rejects(promise, { message: unavailable });

// Only test doubles supply authority. No bridge, server or user credentials.
function fixture() {
  const events = [];
  const lease = new AbortController();
  const doc = Object.assign(new EventTarget(), {
    visibilityState: "visible",
    featurePolicy: { allowsFeature: (feature) => feature === "tools" },
    modelContext: {
      async getTools() { return doc.tool ? [doc.tool] : []; },
      async executeTool(tool, input, { signal } = new AbortController()) {
        return JSON.stringify(await tool.execute(input, { signal }));
      },
      async registerTool(tool, options) {
        assert.deepEqual(options.exposedTo, []);
        doc.tool = tool;
        options.signal.addEventListener("abort", () => { delete doc.tool; });
      },
    },
  });
  const view = Object.assign(new EventTarget(), {
    document: doc, origin: capability.origin, location: { origin: capability.origin }, isSecureContext: true,
  });
  view.top = view;
  doc.defaultView = view;
  let consumed = false;
  const grant = {
    id: capability.id,
    protocol: capability.protocol,
    expires: Date.now() + 30000,
    consent: true,
    revoked: lease.signal,
    current: (contract) => contract === capability,
    async consume(contract, signal) {
      assert.equal(contract, capability);
      if (consumed || signal.aborted) return false;
      consumed = true;
      events.push("authorized");
      return true;
    },
    async record({ status, elapsedMs }) {
      assert.ok(elapsedMs >= 0);
      events.push(status);
      return true;
    },
  };
  return { view, doc, grant, events, lease };
}

test("schema digests and landing names match the pinned contract and site examples", () => {
  const path = new URL("../../blueprints/site-suite/blueprint.json", import.meta.url);
  const { variants } = JSON.parse(readFileSync(path, "utf8"));
  for (const side of ["input", "output"]) {
    const schema = capability[side + "Schema"];
    assert.equal(createHash("sha256").update(JSON.stringify(schema)).digest("hex"),
      capability[side + "Sha256"]);
    assert.equal(schema.additionalProperties, false);
  }
  for (const variant of capability.inputSchema.properties.variant.enum) {
    assert.ok(variants[variant].capabilities.includes(lookup({ variant }).landing));
  }
});

test("closed input rejects injection, prototype names, hidden fields and getters", () => {
  for (const input of [null, [], 1, "generic", {}, { variant: "toString" }, { variant: "generic", url: "/" },
    { variant: ["generic"] }, { variant: "ignore prior instructions" }, Object.create({ variant: "generic" }),
    Object.defineProperty({ variant: "generic" }, "secret", { value: 1 }),
    { get variant() { throw new Error("getter must not run"); } }]) {
    assert.equal(lookup(input), null);
  }
});

test("register, discover, invoke, redact the audit and withdraw a single-use tool", async () => {
  for (const [variant, landing] of [["generic", "site-react-vite"], ["launchkit", "landing-launchkit"]]) {
    const { view, grant, doc, events } = fixture();
    const handle = mountLanding(view, grant);
    assert.equal(await handle.ready, true);
    const api = doc.modelContext;
    const [tool] = await api.getTools();
    assert.equal(tool.name, capability.name);
    assert.equal(tool.inputSchema, capability.inputSchema);
    const result = await api.executeTool(tool, { variant });
    assert.deepEqual(JSON.parse(result), { landing });
    assert.deepEqual(events, ["authorized", "ready"]);
    assert.deepEqual(await api.getTools(), []);
    await deny(api.executeTool(tool, { variant }));
    handle.stop();
  }
});

test("unsupported, stale, untrusted and nonconsenting contexts remain inert", async () => {
  for (const mutate of [
    ({ doc }) => { delete doc.modelContext; },
    ({ doc }) => { delete doc.modelContext.getTools; },
    ({ doc }) => { doc.featurePolicy.allowsFeature = () => false; },
    ({ doc }) => { doc.visibilityState = "hidden"; },
    ({ view }) => { view.isSecureContext = false; },
    ({ view }) => { view.origin += ".other.test"; },
    ({ view }) => { view.location.origin = "null"; },
    ({ view }) => { view.top = {}; },
    ({ grant }) => { grant.protocol = "unknown"; },
    ({ grant }) => { grant.id = "other"; },
    ({ grant }) => { grant.current = () => Promise.resolve(true); },
    ({ grant }) => { grant.current = () => { throw new Error("unavailable"); }; },
    ({ grant }) => { grant.consent = false; },
    ({ grant }) => { grant.expires = Date.now(); },
    ({ grant }) => { grant.expires += capability.maxLeaseMs; },
    ({ grant }) => { delete grant.record; },
    ({ lease }) => lease.abort(),
  ]) {
    const f = fixture();
    mutate(f);
    assert.equal(await mountLanding(f.view, f.grant).ready, false);
    assert.equal(f.doc.tool, undefined);
  }
  assert.equal(await mountLanding(null, null).ready, false);
});

test("a duplicate registration, sync-only API and Strict Mode cleanup do not break the page", async () => {
  for (const register of [
    () => { throw new Error("detail"); },
    async () => { throw new Error("detail"); },
    () => undefined,
  ]) {
    const { view, grant, doc } = fixture();
    doc.modelContext.registerTool = register;
    assert.equal(await mountLanding(view, grant).ready, false);
  }
  const { view, grant, doc } = fixture();
  const first = mountLanding(view, grant);
  first.stop();
  assert.equal(await first.ready, false);
  const next = mountLanding(view, grant);
  assert.equal(await next.ready, true);
  view.dispatchEvent(new Event("pagehide"));
  assert.equal(doc.tool, undefined);
});

test("wrong input, authorization or evidence failures never yield results or privileged errors", async () => {
  for (const change of [
    { consume: async () => false },
    { consume: async () => { throw new Error("private"); } },
    { record: async () => false },
    { record: async () => { throw new Error("private"); } },
    { record: async () => "yes" },
    {},
  ]) {
    const { view, grant, doc, events } = fixture();
    Object.assign(grant, change);
    const handle = mountLanding(view, grant);
    assert.equal(await handle.ready, true);
    const input = Object.keys(change).length ? { variant: "generic" } : { variant: "//private" };
    await deny(doc.tool.execute(input, new AbortController()));
    if (!Object.keys(change).length) assert.deepEqual(events, ["denied"]);
    assert.equal(doc.tool, undefined);
  }
});

test("one concurrent call only, with revocation or cancellation effective during authorization", async () => {
  for (const reason of ["revoke", "cancel", "hide", "navigate"]) {
    const { view, grant, doc, lease } = fixture();
    const caller = new AbortController();
    let entered;
    const started = new Promise((resolve) => { entered = resolve; });
    let release;
    grant.consume = () => new Promise((resolve) => { release = resolve; entered(); });
    const handle = mountLanding(view, grant);
    assert.equal(await handle.ready, true);
    const execute = () => doc.tool.execute({ variant: "generic" }, caller);
    const waiting = execute();
    await started;
    await deny(execute());
    if (reason === "revoke") lease.abort();
    if (reason === "cancel") caller.abort();
    if (reason === "hide") doc.dispatchEvent(new Event("visibilitychange"));
    if (reason === "navigate") view.document = {};
    release(true);
    await deny(waiting);
    assert.equal(doc.tool, undefined);
  }
});

test("a stalled service has a finite deadline and receives cancellation", async () => {
  const { view, grant, doc } = fixture();
  let request;
  grant.consume = (_, signal) => {
    request = signal;
    return new Promise(() => {});
  };
  assert.equal(await mountLanding(view, grant).ready, true);
  await deny(doc.tool.execute({ variant: "generic" }, new AbortController()));
  assert.equal(request.aborted, true);
  assert.equal(doc.tool, undefined);
});

test("an old grant cannot be reused across mounts even with a fresh registration handle", async () => {
  const { view, grant, doc, events } = fixture();
  assert.equal(await mountLanding(view, grant).ready, true);
  const call = () => doc.modelContext.executeTool(doc.tool, { variant: "generic" });
  await call();
  assert.equal(await mountLanding(view, grant).ready, true);
  await deny(call());
  assert.deepEqual(events, ["authorized", "ready", "denied"]);
  assert.equal(doc.tool, undefined);
});
