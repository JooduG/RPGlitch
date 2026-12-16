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

  const result = spawnSync("aislop", ["scan", "--changes", "--json"], {
    cwd: repo_root,
    encoding: "utf8",
    shell: process.platform === "win32",
    timeout: 20000,
  });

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

  const findings = Array.isArray(scan.findings) ? scan.findings : [];
  const blocking = findings.filter((f) => f.severity === "error" || f.fixable === true);

  if (blocking.length === 0) {
    send_response({ decision: "stop" });
    return;
  }

  const summary = blocking
    .slice(0, 5)
    .map((f) => `${f.ruleId || f.rule || "rule"} (${f.file || "?"}:${f.line || "?"}): ${f.message || ""}`)
    .join("; ");

  send_response({
    decision: "continue",
    reason: `aislop found ${blocking.length} blocking issue(s) in changed files: ${summary}. Run \`aislop fix\` for mechanical issues and fix remaining errors in-session before finishing.`,
  });
}

run();
