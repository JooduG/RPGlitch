/**
 * .agents/skills/housekeeping/scripts/tests/gate-planning-handoff.test.js
 * 🧪 GATE: planning-handoff-gate (Stop).
 *
 * NOTE: this gate reads `git status --porcelain`, so assertions stay
 * outcome-agnostic (stop|continue) - the contract pinned here is registration
 * + response shape, not tree state.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { GATE_TABLE } from "../gates.js";
import { handle_planning_handoff } from "../hooks.js";

function capture(fn, payload) {
  let out = "";
  const spy = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    out += String(chunk);
    return true;
  });
  try {
    fn(payload);
  } finally {
    spy.mockRestore();
  }
  return JSON.parse(out.trim());
}

describe("gate planning-handoff-gate", () => {
  it("is registered in GATE_TABLE", () => {
    const gate = GATE_TABLE.find((g) => g.id === "planning-handoff-gate");
    expect(gate.event).toBe("Stop");
    expect(gate.subcommand).toBe("planning-handoff");
  });

  it("answers stop or continue with a reason on continue", () => {
    const res = capture(handle_planning_handoff, { workspacePaths: [process.cwd()] });
    expect(["stop", "continue"]).toContain(res.decision);
    expect(res.decision === "stop" || typeof res.reason === "string").toBe(true);
  });

  it("blocks once on unchanged substantive src/ diff and allows stop on repeat", () => {
    const temp_root = fs.mkdtempSync(path.join(os.tmpdir(), "rpglitch-handoff-"));
    try {
      execSync("git init", { cwd: temp_root, stdio: "ignore" });
      execSync('git config user.email "test@example.com"', { cwd: temp_root, stdio: "ignore" });
      execSync('git config user.name "Test"', { cwd: temp_root, stdio: "ignore" });
      fs.mkdirSync(path.join(temp_root, "src"), { recursive: true });
      const target = path.join(temp_root, "src", "example.js");
      fs.writeFileSync(target, "export const value = 1;\n");
      execSync("git add .", { cwd: temp_root, stdio: "ignore" });
      execSync('git commit -m "init"', { cwd: temp_root, stdio: "ignore" });

      const updated = Array.from({ length: 30 }, (_, index) => `export const line_${index} = ${index};`).join("\n") + "\n";
      fs.writeFileSync(target, updated);

      const first = capture(handle_planning_handoff, { workspacePaths: [temp_root] });
      expect(first.decision).toBe("continue");
      expect(typeof first.reason).toBe("string");

      const second = capture(handle_planning_handoff, { workspacePaths: [temp_root] });
      expect(second.decision).toBe("stop");
    } finally {
      fs.rmSync(temp_root, { recursive: true, force: true });
    }
  });
});
