import { useState } from "react";
import "./presentation.css";

export function Disclosure() {
  const [open, setOpen] = useState(false);
  return (
    <section className="panel" aria-label="Project settings">
      <button
        type="button"
        className="button"
        aria-controls="options"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Project details
      </button>
      <p id="options" hidden={!open}>
        Your changes stay local.
      </p>
    </section>
  );
}
