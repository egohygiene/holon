// No Remult imports here or in the client. A specific request shape is the
// only way across the boundary, even with a fully authenticated session.
export class Failure extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

function valid(condition) {
  if (!condition) throw new Failure(400, "invalid_request");
}

export function command(value, creating) {
  valid(value && typeof value === "object" && !Array.isArray(value));
  const keys = Object.keys(value);
  valid(keys.length && keys.every((key) => key === "title" || (!creating && key === "done")));
  const result = {};
  if (keys.includes("title")) {
    const title = value.title;
    valid(typeof title === "string" && title.length <= 80 && title.trim() === title &&
      title.length > 0 && !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(title));
    result.title = title;
  }
  if (keys.includes("done")) {
    valid(typeof value.done === "boolean");
    result.done = value.done;
  }
  return result;
}

export function query(entries) {
  const seen = new Set();
  const filter = {};
  const options = { page: 1, limit: 10, orderBy: { id: "asc" } };
  for (const [key, value] of entries) {
    valid(!seen.has(key));
    seen.add(key);
    if (key === "done") {
      valid(["true", "false"].includes(value));
      filter.done = value === "true";
    } else if (key === "sort") {
      valid(["asc", "desc"].includes(value));
      options.orderBy.id = value;
    } else {
      valid(["page", "limit"].includes(key) && /^[1-9]\d{0,2}$/.test(value));
      valid(Number(value) <= (key === "limit" ? 25 : 100));
      options[key] = Number(value);
    }
  }
  return { filter, ...options };
}

export function projectTask(row) {
  const { id, title, done, created } = row;
  if (typeof id !== "string" || typeof title !== "string" || typeof done !== "boolean" ||
    typeof created !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(created) ||
    !Number.isFinite(Date.parse(created)) || new Date(created).toISOString() !== created) {
    throw new Failure(500, "invalid_record");
  }
  return { id, title, done, created };
}

// Listener keys come exclusively from the authenticated server session.
// Never send task contents over the invalidation stream.
export function sessions(now) {
  const active = new Map();
  function revoke(id) {
    const session = active.get(id);
    active.delete(id);
    session?.listener?.close();
  }
  function lookup(id) {
    const session = active.get(id);
    if (session && now() < session.until) return session;
    revoke(id);
    throw new Failure(401, "login_required");
  }
  function expire() {
    for (const [id, session] of active) if (now() >= session.until) revoke(id);
  }
  return {
    open(id, actor) {
      expire();
      if (typeof id !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(id) ||
          typeof actor !== "string" || !actor.trim() || active.has(id)) {
        throw new Failure(400, "invalid_session");
      }
      if (active.size >= 32) throw new Failure(429, "session_limit");
      active.set(id, { actor, until: now() + 5 * 60_000 });
    },
    actor: (id) => lookup(id).actor,
    subscribe(id, listener) {
      const session = lookup(id);
      session.listener?.close();
      session.listener = listener;
      return () => {
        if (session.listener === listener) delete session.listener;
      };
    },
    invalidate(actor) {
      expire();
      for (const session of active.values()) {
        if (session.actor === actor) session.listener?.send();
      }
    },
    expire,
    revoke,
    close() {
      for (const id of active.keys()) revoke(id);
    },
  };
}
