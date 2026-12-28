import { useEffect } from "react";
import { mountLanding } from "./register.mjs";

// Optional sibling of ordinary UI. Pass null until explicit scoped consent.
// Use the same grant object across renders. A new grant requires a new choice.
export function LandingTool({ grant }) {
  useEffect(() => {
    if (!grant || typeof window === "undefined") return;
    const handle = mountLanding(window, grant);
    return handle.stop;
  }, [grant]);
  return null;
}
