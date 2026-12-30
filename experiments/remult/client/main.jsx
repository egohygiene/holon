import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

/** @typedef {{ id: string, title: string, done: boolean, created: string }} Task */

async function request(ticket, path, method = "GET", input, signal) {
  const response = await fetch("/api/v1/" + path, {
    method, signal,
    headers: { Authorization: "Bearer " + ticket, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(response.status === 401 ? "Session ended." : "Request failed.");
  return response;
}

// Only invalidations arrive over the stream. Always re-read through the
// authenticated API. Any received chunk also triggers a catch-up on connect.
function Board({ ticket, leave }) {
  const [board, setBoard] = useState(null);
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const filter = open ? "&done=false" : "";
    request(ticket, "tasks?limit=5&page=" + page + filter, "GET", undefined, controller.signal)
      .then((response) => response.json())
      .then((result) => { if (!controller.signal.aborted) setBoard(result); })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err.message);
          setBoard(null);
        }
      });
    return () => controller.abort();
  }, [ticket, revision, page, open]);
  useEffect(() => {
    const controller = new AbortController();
    async function listen() {
      const stream = await request(ticket, "events", "GET", undefined, controller.signal);
      for await (const chunk of stream.body) if (chunk.length) refresh((i) => i + 1);
      throw new Error("Session disconnected.");
    }
    listen().catch((err) => {
      if (!controller.signal.aborted) leave(err.message);
    });
    return () => controller.abort();
  }, [ticket, leave]);
  async function change(path, method, input) {
    setBusy(true);
    setError("");
    try {
      await request(ticket, path, method, input);
      refresh((i) => i + 1);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return <>
    <button disabled={busy} onClick={async () => {
      if (await change("session", "DELETE")) leave("Session ended.");
    }}>Sign out</button>
    <p role="alert">{error}</p>
    {board ? <>
      <h2>{board.board}</h2>
      <form onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const title = form.elements.namedItem("title").value.trim();
        if (title && await change("tasks", "POST", { title })) form.reset();
      }}>
        <label>New task <input name="title" required maxLength={80} /></label>
        <button disabled={busy}>Add</button>
      </form>
      <label><input type="checkbox" checked={open} onChange={() => {
        setOpen(!open);
        setPage(1);
      }}/> Show incomplete only</label>
      <ul>{board.tasks.map(/** @param {Task} task */ (task) => (
        <li key={task.id}>
          <label><input type="checkbox" checked={task.done} disabled={busy}
            onChange={() => change("tasks/" + task.id, "PATCH", { done: !task.done })} />
            {" "}{task.title}</label>
          <button disabled={busy} aria-label={"Delete " + task.title}
            onClick={() => change("tasks/" + task.id, "DELETE")}>Delete</button>
        </li>
      ))}</ul>
      {!board.tasks.length && <p>No tasks on this page.</p>}
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
      {" Page " + page + " "}
      <button disabled={board.tasks.length < 5 || page === 100} onClick={() => setPage(page + 1)}>Next</button>
    </> : !error && <p role="status">Loading…</p>}
  </>;
}

function App() {
  const [ticket, setTicket] = useState("");
  const [message, setMessage] = useState("");
  const leave = React.useCallback((reason) => {
    setTicket("");
    setMessage(reason);
  }, []);
  return <main>
    <h1>Local reading board</h1>
    {ticket ? <Board ticket={ticket} leave={leave} /> : <>
      <p role="status">{message}</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        setTicket(event.currentTarget.elements.namedItem("key").value.trim());
      }}>
        <label>Five-minute code from the server terminal
          <input type="password" autoComplete="off" name="key" required maxLength={80} />
        </label>
        <button>Open sample board</button>
      </form>
    </>}
  </main>;
}

createRoot(document.getElementById("root")).render(<App />);
