// Install Chromium into node_modules, not the user's cache folder.
import { spawnSync } from "node:child_process";

const r = spawnSync("npx", ["playwright", "install", "chromium"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: "0" },
});
process.exit(r.status ?? 1);
