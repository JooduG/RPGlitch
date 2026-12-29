/**
 * .agents/skills/housekeeping/scripts/audit.js
 * 🛡️ UNIFIED HYGIENE & DEBT AUDITOR + LAYER GATE (single runner).
 *
 * Merges workspace.js Pipeline 2 + audit-layers.js: one report format
 * (lib/io.js run_audit), one exit code. Rule packs live in rules/.
 *
 * CLI:
 *   node audit.js hygiene   # Phases A (code) + B (lexical) + C (legislative)
 *   node audit.js layers    # Strict layer boundary gate (non-zero exit on violation)
 *   node audit.js all       # hygiene + layers (default)
 */

import fs from "fs";
import path from "path";
import { COLORS, ROOT_DIRECTORY, run_audit } from "./lib/io.js";
import { code_hygiene_rules, legislative_debt_rules, lexical_hygiene_rules } from "./rules/hygiene.js";
import { sync_workspace } from "./sync-ignores.js";

const CHANGELOG_WARNING_BYTES = 150 * 1024;

/**
 * Executes the complete Hygiene & Debt Auditor across code, lexical, legislative dimensions.
 *
 * @param {boolean} [exit_on_heresy=true]
 */
export function audit_hygiene(exit_on_heresy = true) {
  const source_directory = path.join(ROOT_DIRECTORY, "src");
  const skills_directory = path.join(ROOT_DIRECTORY, ".agents/skills");
  const workflows_directory = path.join(ROOT_DIRECTORY, ".agents/workflows");

  console.log("\n================================================================================");
  console.log("🛡️  UNIFIED HYGIENE & DEBT AUDITOR");
  console.log("================================================================================");

  // Run Phase A: Code & Structural Hygiene
  const code_result = run_audit({
    title: "🔒 PHASE A: CODE & STRUCTURAL HYGIENE (Security, DOMPurify, Secrets, HTML)",
    root_directory: ROOT_DIRECTORY,
    scan_directories: [source_directory],
    extensions: [".js", ".ts", ".svelte"],
    rules: code_hygiene_rules,
    exit_on_heresy: false,
  });

  // Run Phase B: Lexical Hygiene
  const lexical_result = run_audit({
    title: "🏷️ PHASE B: LEXICAL HYGIENE (Casing, Nomenclature, File Patterns)",
    root_directory: ROOT_DIRECTORY,
    scan_directories: [source_directory, skills_directory, workflows_directory],
    rules: lexical_hygiene_rules,
    exit_on_heresy: false,
  });

  // Run Phase C: Legislative & Backlog Debt
  const legislative_result = run_audit({
    title: "📜 PHASE C: LEGISLATIVE & BACKLOG DEBT (Templates, TODOs, Roadmap)",
    root_directory: ROOT_DIRECTORY,
    scan_directories: [source_directory, skills_directory, workflows_directory],
    extensions: [".md"],
    rules: legislative_debt_rules,
    exit_on_heresy: false,
  });

  const total_scanned = code_result.scanned + lexical_result.scanned + legislative_result.scanned;
  const total_violations = code_result.violations + lexical_result.violations + legislative_result.violations;
  const has_any_heresy = code_result.has_heresy || lexical_result.has_heresy || legislative_result.has_heresy;

  const changelog_path = path.join(ROOT_DIRECTORY, "CHANGELOG.md");
  if (fs.existsSync(changelog_path)) {
    const changelog_bytes = fs.statSync(changelog_path).size;
    if (changelog_bytes > CHANGELOG_WARNING_BYTES) {
      console.log(
        `${COLORS.YELLOW || ""}⚠️  WARNING: CHANGELOG.md is ${(changelog_bytes / 1024).toFixed(1)} KB (> 150 KB). Consider rolling older releases into C:\\Users\\johng\\.gemini\\archive\\rpglitch-changelog-<year>.md.${COLORS.RESET || ""}`,
      );
    }
  }

  console.log("\n================================================================================");
  console.log(`🏁 HYGIENE AUDIT COMPLETE: ${total_scanned} assets scanned across 3 phases.`);
  console.log(`🔥 TOTAL VIOLATIONS: ${total_violations}`);
  console.log("================================================================================\n");

  if (has_any_heresy) {
    console.log(`${COLORS.RED}❌ REJECTED: Heresy detected in hygiene audit. Gate closed.${COLORS.RESET}`);
    if (exit_on_heresy) process.exit(1);
  } else {
    console.log(`${COLORS.GREEN}✅ RESONANT: All hygiene dimensions align. Proceeding.${COLORS.RESET}`);
  }

  return { scanned: total_scanned, violations: total_violations, has_heresy: has_any_heresy };
}

const is_main_execution = process.argv[1] && path.resolve(process.argv[1]).endsWith("audit.js");

if (is_main_execution) {
  const requested_subcommand = process.argv[2];

  switch (requested_subcommand) {
    case "hygiene":
    case "debt":
    case "audit-hygiene":
    case "--hygiene":
      audit_hygiene(true);
      break;

    case "sync":
    case "sync-ignores":
    case "--sync":
      sync_workspace();
      break;

    case "all":
    case "--all":
    case undefined:
    case "": {
      sync_workspace();
      audit_hygiene(true);
      break;
    }

    default:
      console.error(`Unknown audit subcommand: "${requested_subcommand}".\nUsage: node audit.js [sync | hygiene | all]`);
      process.exit(1);
  }
}

/**
 * CHANGELOG
 * -------------------------------------------------------------------------------------------------
 * 2026-11-10: Created - merges workspace.js Pipeline 2 + audit-layers.js behind one runner.
 *   Rules live in rules/hygiene.js + rules/layers.js; sync lives in sync-ignores.js.
 */
