// The service receives one runtime binding. Log readiness, never process.env.
import { check } from "./.config/holon/environment/profile.mjs";

try {
  check("service");
  if (!process.env.SERVER_TOKEN) throw new Error();
  console.log("ready");
} catch {
  console.error("unavailable");
  process.exitCode = 1;
}
