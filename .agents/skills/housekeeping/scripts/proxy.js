/**
 * .agents/skills/housekeeping/scripts/proxy.js
 * 🔌 GLOBAL TOOL PROXY - developer-tool fan-out with local CI fallbacks.
 *
 * Split from bridges.js (see deepwiki-bridge.js for the DeepWiki SSE bridge).
 * Usage:
 *   node proxy.js summarize --mode=parallel <cmd...>
 *   node proxy.js <knowledge|ingest-web|forge-skill|forge-svelte|audit-customizations> [args...]
 */

import { spawn, spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

export const GLOBAL_TOOL_PATHS = Object.freeze({
  summarize: ".gemini/config/skills/planning/scripts/summarize.js",
  knowledge: ".gemini/config/plugins/developer-database-plugin/scripts/developer-database.js",
  "ingest-web": ".gemini/config/plugins/developer-database-plugin/scripts/ingest-web.js",
  "forge-skill": ".gemini/config/skills/skill-writing/scripts/forge-skill.js",
  "forge-svelte": ".gemini/config/plugins/svelte/skills/svelte/scripts/forge-svelte.js",
  "audit-customizations": ".gemini/config/skills/customize-antigravity/scripts/audit-customizations.js",
});

function print_summary(mode, results) {
  const max_width = Math.max(...results.map((r) => r.name.length), 0);
  console.log(`\n── Summary (${mode}) ──`);
  for (const r of results) {
    const label = r.name.padEnd(max_width);
    const secs = (r.duration_ms / 1000).toFixed(1);
    if (r.status === "pass") console.log(`✅ ${label}  (${secs}s)`);
    else if (r.status === "skip") console.log(`⏭️ ${label}  (skipped)`);
    else console.log(`❌ ${label}  (${secs}s, exit ${r.code})`);
  }
}

/**
 * Proxies a global developer tool or runs the local pnpm fallback.
 *
 * @param {string} tool_name Target tool name.
 * @param {string[]} tool_arguments Additional CLI arguments.
 */
export async function proxy_global_tool(tool_name, tool_arguments) {
  const relative_path = GLOBAL_TOOL_PATHS[tool_name];
  if (!relative_path) {
    console.error(`Unknown tool name: "${tool_name}"`);
    process.exit(1);
  }

  const home_directory = process.env.TEST_HOME_DIR || os.homedir();
  const absolute_tool_path = path.join(home_directory, relative_path);

  if (fs.existsSync(absolute_tool_path)) {
    const process_result = spawnSync("node", [absolute_tool_path, ...tool_arguments], { stdio: "inherit" });
    process.exit(process_result.status ?? 0);
  } else {
    const already_noticed = process.env.TOOL_BRIDGE_FALLBACK_NOTICED === "1";
    if (!already_noticed) {
      console.log(`[Proxy] Global tool "${tool_name}" not found at "${absolute_tool_path}". Using local fallback.`);
      process.env.TOOL_BRIDGE_FALLBACK_NOTICED = "1";
    }

    if (tool_name === "summarize") {
      const is_parallel_mode = tool_arguments.includes("--mode=parallel");
      const target_commands = tool_arguments.filter((argument) => !argument.startsWith("--"));

      if (target_commands.length === 0) {
        console.log("[Proxy] No sub-commands passed to summarize. Exiting.");
        process.exit(0);
      }

      if (is_parallel_mode) {
        console.log(`[Proxy] Concurrently running local commands in parallel: ${target_commands.join(", ")}`);
        const execution_promises = target_commands.map((command_name) => {
          return new Promise((resolve) => {
            const started_at = Date.now();
            console.log(`>> [Proxy] Spawning (parallel): pnpm run ${command_name}`);
            const child_process = spawn("pnpm run " + command_name, { stdio: "inherit", shell: true });
            child_process.on("error", (spawn_error) => {
              console.error(`Failed to spawn "pnpm run ${command_name}": ${spawn_error.message}`);
              resolve({ name: command_name, status: "fail", code: 1, duration_ms: Date.now() - started_at });
            });
            child_process.on("close", (exit_code) => {
              const code = exit_code ?? 1;
              resolve({ name: command_name, status: code === 0 ? "pass" : "fail", code, duration_ms: Date.now() - started_at });
            });
          });
        });

        const results = await Promise.all(execution_promises);
        print_summary("parallel", results);
        const failed = results.some((r) => r.status === "fail");
        process.exit(failed ? 1 : 0);
      } else {
        console.log(`[Proxy] Sequentially running local commands: ${target_commands.join(", ")}`);
        const results = [];
        let first_error_code = 0;
        for (let i = 0; i < target_commands.length; i++) {
          const command_name = target_commands[i];
          const started_at = Date.now();
          console.log(`\n>> [Proxy] Executing: pnpm run ${command_name}`);
          const execution_result = spawnSync("pnpm run " + command_name, { stdio: "inherit", shell: true });
          const code = execution_result.status ?? 1;
          const duration_ms = Date.now() - started_at;
          if (code !== 0) {
            results.push({ name: command_name, status: "fail", code, duration_ms });
            for (let j = i + 1; j < target_commands.length; j++) {
              results.push({ name: target_commands[j], status: "skip", code: null, duration_ms: 0 });
            }
            first_error_code = code;
            break;
          }
          results.push({ name: command_name, status: "pass", code: 0, duration_ms });
        }
        print_summary("sequential", results);
        process.exit(first_error_code);
      }
    } else {
      console.log(`[Proxy] Tool "${tool_name}" is developer-only and not required for CI builds. Skipping.`);
      process.exit(0);
    }
  }
}

const command_line_arguments = process.argv.slice(2);

if (command_line_arguments.length === 0) {
  console.error("Usage: node proxy.js <summarize | knowledge | ingest-web | forge-skill | forge-svelte | audit-customizations> [args...]");
  process.exit(1);
}

await proxy_global_tool(command_line_arguments[0], command_line_arguments.slice(1));

/**
 * CHANGELOG
 * -------------------------------------------------------------------------------------------------
 * 2026-11-24: Added `audit-customizations` to GLOBAL_TOOL_PATHS and CLI usage.
 * 2026-11-10: Split from bridges.js - global-tool proxy half. DeepWiki SSE bridge now lives in
 *   deepwiki-bridge.js. bridges.js is a deprecated re-export shim (removed next pass).
 */
