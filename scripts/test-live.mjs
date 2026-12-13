// Sets LIVE for playwright.config.ts in a way that works in every shell.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

if (!existsSync(".env.local")) {
  console.error("The live suite needs .env.local. Run scripts/configure.ps1 first.");
  process.exit(1);
}
const { status } = spawnSync("npx playwright test --project=live", {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, LIVE: "1" },
});
process.exit(status ?? 1);
