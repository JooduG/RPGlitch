import { spawnSync } from "child_process";
import fs from "fs";

function read_stdin_payload() {
  try {
    const raw = fs.readFileSync(0, "utf8").replace(/^\uFEFF/, "");
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function resolve_repo_root(payload) {
  const workspace_path = payload?.workspacePaths?.[0];
  if (workspace_path && fs.existsSync(workspace_path)) {
    return workspace_path;
  }
  const cwd = process.cwd();
  return cwd.endsWith(".agents") ? fs.realpathSync(cwd + "/..") : cwd;
}

function send_response(response) {
  process.stdout.write(JSON.stringify(response) + "\n");
}

function run() {
  const payload = read_stdin_payload();
  const repo_root = resolve_repo_root(payload);

  const result = spawnSync(
    "aislop",
    ["scan", "--changes", "--json", "--ignore", "eslint/no-undef,ai-slop/narrative-comment"],
    {
      cwd: repo_root,
      encoding: "utf8",
      shell: process.platform === "win32",
      timeout: 20000,
    },
  );

  if (result.error || !result.stdout) {
    send_response({ decision: "stop" });
    return;
  }

  let scan;
  try {
    const json_start = result.stdout.indexOf("{");
    if (json_start === -1) {
      send_response({ decision: "stop" });
      return;
    }
    scan = JSON.parse(result.stdout.slice(json_start));
  } catch {
    send_response({ decision: "stop" });
    return;
  }

  const findings = Array.isArray(scan.diagnostics)
    ? scan.diagnostics
    : Array.isArray(scan.findings)
      ? scan.findings
      : [];
  const blocking = findings.filter((f) => f.severity === "error");

  if (blocking.length === 0) {
    send_response({ decision: "stop" });
    return;
  }

  const summary = blocking
    .slice(0, 5)
    .map((f) => `${f.rule || f.ruleId || "rule"} (${f.filePath || f.file || "?"}:${f.line || "?"}): ${f.message || ""}`)
    .join("; ");

  send_response({
    decision: "continue",
    reason: `aislop found ${blocking.length} error(s) in changed files: ${summary}. Fix these errors in-session before finishing.`,
  });
}

run();
