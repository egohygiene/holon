import { Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { report } from "site-diagnostics";

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <h1>Unavailable</h1> : this.props.children;
  }
}

function Page() {
  if (location.hash === "#fail") throw new TypeError("PRIVATE");
  return <h1>Ready</h1>;
}

// React 19 forwards handled errors here. Replace any existing raw console.error in the boundary.
const root = createRoot(document.getElementById("root")!, { onCaughtError: report });
root.render(<Boundary><Page /></Boundary>);
