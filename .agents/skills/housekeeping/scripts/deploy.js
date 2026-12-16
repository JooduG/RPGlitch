/**
 * .agents/skills/housekeeping/scripts/deploy.js
 * 🚀 LOCAL DEPLOY SHIM - resolves the Perchance plugin deploy script without
 * hardcoding a machine-specific absolute path.
 *
 * Resolution order:
 *   1. $PERCHANCE_DEPLOY_SCRIPT (if set and exists)
 *   2. ~/.gemini/config/plugins/perchance/scripts/deploy.js
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const default_target = path.join(os.homedir(), ".gemini", "config", "plugins", "perchance", "scripts", "deploy.js");
const env_target = process.env.PERCHANCE_DEPLOY_SCRIPT;
const target = env_target && fs.existsSync(env_target) ? env_target : default_target;

if (!fs.existsSync(target)) {
  console.error(
    `[deploy] Perchance deploy script not found at: ${target}\n` +
      '  Set PERCHANCE_DEPLOY_SCRIPT or install the perchance plugin (e.g. "$HOME/.gemini/config/plugins/perchance/scripts/deploy.js").',
  );
  process.exit(1);
}
const result = spawnSync("node", [target, ...process.argv.slice(2)], { stdio: "inherit" });
process.exit(result.status ?? 0);

/**
 * CHANGELOG
 * -------------------------------------------------------------------------------------------------
 * 2026-12-17: Updated default fallback to ~/.gemini/config/plugins/perchance/scripts/deploy.js.
 * 2026-11-10: Created - replaces the hardcoded C:/Users/johng/... deploy:auto path in package.json.
 */
