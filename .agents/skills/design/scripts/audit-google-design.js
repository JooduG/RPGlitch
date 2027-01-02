import { execSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(`Usage: node .agents/skills/design/scripts/audit-google-design.js [--help]

Validates DESIGN.md YAML frontmatter using @google/design.md (pnpm exec designmd lint).
Exits 1 if broken-token schema errors > 0 or output cannot be parsed; schema warnings remain non-blocking (exit 0).`);
  process.exit(0);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const designMd = path.resolve(__dirname, "../../../../DESIGN.md");

const OKLCH_NONE_RE = /'oklch\(\s*\d*\.?\d+%?\s+\d*\.?\d+\s+none(?:\s*\/\s*[\d.]+%?)?\s*\)' is not a valid color\./i;
const isExpectedRpglitchWarning = (f) =>
  (f.path === "colors" && f.message.includes("No 'primary' color defined")) || (f.path === "theme" && f.message.includes("not a recognized schema key"));

let rawOutput;
try {
  rawOutput = execSync(`pnpm exec designmd lint "${designMd}" --format json`, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
} catch (err) {
  rawOutput = err.stdout ?? "";
}

let hasErrors;
try {
  const result = JSON.parse(rawOutput || "{}");
  const findings = result.findings ?? [];
  const errorFindings = findings.filter((f) => f.severity === "error" && !OKLCH_NONE_RE.test(f.message));
  const warningFindings = findings.filter((f) => f.severity === "warning" && !isExpectedRpglitchWarning(f));
  const infoFindings = findings.filter((f) => f.severity === "info");

  console.log("\n================================================================================");
  console.log("📐 AUDIT: DESIGN.md SPEC COMPLIANCE (@google/design.md)");
  console.log("================================================================================\n");

  if (errorFindings.length > 0) {
    console.log(`\x1b[31m[ERRORS]\x1b[0m ${errorFindings.length} broken token reference(s):`);
    errorFindings.forEach((f) => console.log(`  ⛔ ${f.path}: ${f.message}`));
    console.log("");
  }
  if (warningFindings.length > 0) {
    console.log(`\x1b[33m[WARNINGS]\x1b[0m ${warningFindings.length} warning(s):`);
    warningFindings.forEach((f) => console.log(`  ⚠️  ${f.path}: ${f.message}`));
    console.log("");
  }
  if (infoFindings.length > 0) {
    console.log(`\x1b[36m[INFO]\x1b[0m ${infoFindings.length} info(s):`);
    infoFindings.forEach((f) => console.log(`  ℹ️  ${f.path}: ${f.message}`));
    console.log("");
  }

  console.log(`📊 Summary - errors: ${errorFindings.length} | warnings: ${warningFindings.length} | info: ${infoFindings.length}`);
  hasErrors = errorFindings.length > 0;
  console.log(hasErrors ? "\n\x1b[31m❌ SPEC GATE FAILED: Fix DESIGN.md errors above.\x1b[0m\n" : "\n\x1b[32m✅ SPEC SCAN COMPLETE.\x1b[0m\n");
} catch {
  console.error("\x1b[31m❌ @google/design.md spec scan failed (unparseable output).\x1b[0m");
  hasErrors = true;
}

process.exit(hasErrors ? 1 : 0);
