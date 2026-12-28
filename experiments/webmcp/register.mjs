import { capability, lookup } from "./landing.mjs";

const denied = () => new Error("holon_tool_unavailable");
const inactive = Object.freeze({ ready: Promise.resolve(false), stop() {} });

// Bound even a provider which ignores cancellation. No retry or global reset.
async function bounded(operation, signal, ms) {
  let timer;
  let cancel;
  try {
    return await Promise.race([
      new Promise((_, reject) => {
        cancel = () => reject(denied());
        if (signal.aborted) cancel();
        else signal.addEventListener("abort", cancel, { once: true });
        timer = setTimeout(cancel, ms);
      }),
      Promise.resolve().then(() => {
        if (signal.aborted) throw denied();
        return operation();
      }),
    ]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

// grant is a trusted, short-lived consumer port, never an argument from the tool.
// It binds a server-side actor, consent record and single-use nonce out of band.
export function mountLanding(view, grant) {
  let stop = () => {};
  try {
    const doc = view.document;
    const manager = doc.modelContext;
    const { expires, revoked, current, consume, record } = grant;
    const issued = Date.now();
    const scope = new AbortController();
    let registered = false;
    let used = false;
    let expiry;

    function active() {
      const now = Date.now();
      return !scope.signal.aborted && !revoked.aborted && now >= issued && now < expires &&
        view.isSecureContext === true && view.top === view &&
        view.origin === capability.origin && view.location.origin === capability.origin &&
        view.document === doc && doc.defaultView === view && doc.visibilityState === "visible" &&
        doc.modelContext === manager &&
        (doc.permissionsPolicy ?? doc.featurePolicy)?.allowsFeature("tools") === true &&
        current(capability) === true;
    }

    if (!Number.isSafeInteger(expires) || expires - issued > capability.maxLeaseMs ||
        grant.protocol !== capability.protocol || grant.id !== capability.id ||
        grant.consent !== true || revoked.aborted !== false ||
        typeof consume !== "function" || typeof record !== "function" ||
        typeof manager?.registerTool !== "function" || typeof manager.getTools !== "function" ||
        typeof manager.executeTool !== "function" || !active()) return inactive;

    stop = () => {
      if (scope.signal.aborted) return;
      scope.abort();
      clearTimeout(expiry);
      view.removeEventListener("pagehide", stop);
      doc.removeEventListener("visibilitychange", stop);
      revoked.removeEventListener("abort", stop);
    };
    view.addEventListener("pagehide", stop);
    doc.addEventListener("visibilitychange", stop);
    revoked.addEventListener("abort", stop, { once: true });
    expiry = setTimeout(stop, expires - issued);

    async function execute(input, options) {
      if (!registered || used || scope.signal.aborted) throw denied();
      used = true; // Claim before awaiting authorization. Even malformed calls spend the handle.
      const began = Date.now();
      const call = new AbortController();
      const cancel = () => call.abort();
      const signal = options?.signal;
      try {
        if (signal?.aborted !== false || !active()) throw denied();
        signal.addEventListener("abort", cancel, { once: true });
        scope.signal.addEventListener("abort", cancel, { once: true });
        return await bounded(async () => {
          const output = lookup(input);
          // The server atomically revalidates authority, claims the nonce,
          // enforces limits and starts a decision record. No tool arguments leave.
          const allowed = output !== null && await consume(capability, call.signal) === true;
          if (call.signal.aborted) throw denied();
          const status = allowed && active() ? "ready" : "denied";
          const saved = await record({ status, elapsedMs: Date.now() - began }, call.signal);
          if (saved !== true || status !== "ready" || !active() || call.signal.aborted ||
              Date.now() - began >= capability.deadlineMs) throw denied();
          return output;
        }, call.signal, capability.deadlineMs);
      } catch {
        throw denied();
      } finally {
        signal?.removeEventListener?.("abort", cancel);
        scope.signal.removeEventListener("abort", cancel);
        cancel();
        stop();
      }
    }

    const { name, description, inputSchema } = capability;
    const tool = { name, description, inputSchema, annotations: { readOnlyHint: true }, execute };
    const ready = bounded(async () => {
      if (!active()) throw denied();
      const registration = manager.registerTool(tool, { exposedTo: [], signal: scope.signal });
      if (!registration || typeof registration.then !== "function") throw denied();
      await registration;
      if (!active()) throw denied();
      registered = true;
      return true;
    }, scope.signal, capability.deadlineMs).catch(() => {
      stop();
      return false;
    });
    return { ready, stop };
  } catch {
    stop();
    return inactive;
  }
}
