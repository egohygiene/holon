import Fuse from "fuse.js";

export function smoke() {
  const index = new Fuse(["site", "local search", "document"], { threshold: 0.3 });
  return index.search("local serch")[0]?.item === "local search";
}
