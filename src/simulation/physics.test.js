import { describe, expect, it } from "vitest";
import { evaluate_round_physics, select_speaker_turns } from "./physics.js";

function unit(x, y, z = 0) {
  const norm = Math.hypot(x, y, z) || 1;
  return new Float32Array([x / norm, y / norm, z / norm]);
}

function with_dot(score) {
  const clamped = Math.max(-1, Math.min(1, score));
  return new Float32Array([clamped, Math.sqrt(1 - clamped * clamped), 0]);
}

describe("select_speaker_turns", () => {
  it("returns empty array for empty or non-array input", () => {
    expect(select_speaker_turns([])).toEqual([]);
    expect(select_speaker_turns(null)).toEqual([]);
  });

  it("filters to the requested speaker role and skips blank entries", () => {
    const history = [
      { role: "fractal", text: "Rain falls." },
      { role: "user", text: "U1" },
      { role: "ai", text: "A1" },
      { role: "user", text: "   " },
      { role: "user", text: "U2" },
      { role: "ai", text: "A2" },
    ];
    expect(select_speaker_turns(history, "user").map((t) => t.text)).toEqual(["U1", "U2"]);
    expect(select_speaker_turns(history, "ai").map((t) => t.text)).toEqual(["A1", "A2"]);
  });

  it("enforces max_turns cap keeping newest turns", () => {
    const history = [
      { role: "ai", text: "A1" },
      { role: "ai", text: "A2" },
      { role: "ai", text: "A3" },
    ];
    expect(select_speaker_turns(history, "ai", 2).map((t) => t.text)).toEqual(["A2", "A3"]);
  });
});

describe("evaluate_round_physics", () => {
  it("returns empty cue and null telemetry on empty or non-array input", () => {
    expect(evaluate_round_physics({ vectors: [] })).toEqual({ cue: "", telemetry: null });
    expect(evaluate_round_physics({ vectors: null })).toEqual({ cue: "", telemetry: null });
  });

  it("computes step_distance, stagnation, and max future_alignment across distinct future_vectors", () => {
    const result = evaluate_round_physics({ vectors: [unit(1, 0), unit(0, 1)], future_vectors: [unit(0, 0, 1), unit(0, 1)] });
    expect(result.telemetry.step_distance).toBeCloseTo(1, 5);
    expect(result.telemetry.stagnation).toBeCloseTo(0, 5);
    expect(result.telemetry.future_alignment).toBeCloseTo(1, 5);
    expect(result.telemetry.flags).toContain("FUTURE_APPROACH");
    expect(result.cue).toMatch(/Future check/i);
  });

  it("does not trigger STALL on fewer than 3 same-speaker turns", () => {
    const v = unit(1, 0);
    const result = evaluate_round_physics({ vectors: [v, v] });
    expect(result.telemetry.flags).not.toContain("STALL");
  });

  it("triggers STALL when 3+ same-speaker turns loop and prioritizes it over FUTURE_APPROACH", () => {
    const v = unit(1, 0);
    const result = evaluate_round_physics({ vectors: [unit(0.8, 0.6), v, v], future_vectors: [v] });
    expect(result.telemetry.flags).toContain("STALL");
    expect(result.telemetry.future_alignment).toBeCloseTo(1, 5);
    expect(result.cue).toMatch(/Scene momentum check/i);
  });

  it("triggers STALL for a tight loop (step 0.09 / stagnation 0.91)", () => {
    const result = evaluate_round_physics({ vectors: [unit(1, 0), unit(1, 0), with_dot(0.91)] });
    expect(result.telemetry.step_distance).toBeCloseTo(0.09, 4);
    expect(result.telemetry.stagnation).toBeCloseTo(0.91, 4);
    expect(result.telemetry.flags).toContain("STALL");
  });

  it("triggers STALL inside the recalibrated band (stagnation 0.89 / step 0.11)", () => {
    const result = evaluate_round_physics({ vectors: [unit(1, 0), unit(1, 0), with_dot(0.89)] });
    expect(result.telemetry.stagnation).toBeCloseTo(0.89, 4);
    expect(result.telemetry.step_distance).toBeCloseTo(0.11, 4);
    expect(result.telemetry.flags).toContain("STALL");
    expect(result.cue).toMatch(/Scene momentum check/i);
  });

  it("does not trigger STALL at stagnation 0.87 (inside the normal prose band)", () => {
    const result = evaluate_round_physics({ vectors: [unit(1, 0), unit(1, 0), with_dot(0.87)] });
    expect(result.telemetry.stagnation).toBeCloseTo(0.87, 4);
    expect(result.telemetry.step_distance).toBeCloseTo(0.13, 4);
    expect(result.telemetry.flags).not.toContain("STALL");
  });

  it("escalates the momentum cue on a second consecutive stall suffix", () => {
    const v = unit(1, 0);
    const result = evaluate_round_physics({ vectors: [unit(0, 1), v, v, v, v] });
    expect(result.telemetry.flags).toContain("STALL");
    expect(result.telemetry.stall_streak).toBe(2);
    expect(result.cue).toMatch(/repeated stall/i);
  });

  it("escalates to a mandatory scene-state change on a persistent stall", () => {
    const v = unit(1, 0);
    const result = evaluate_round_physics({ vectors: [v, v, v, v, v] });
    expect(result.telemetry.flags).toContain("STALL");
    expect(result.telemetry.stall_streak).toBe(3);
    expect(result.cue).toMatch(/persistent stall/i);
    expect(result.cue).toMatch(/MUST change the scene state/i);
    expect(result.cue).not.toMatch(/critical stall/i);
  });

  it("escalates to a critical stall with forbidden patterns and a required end state", () => {
    const v = unit(1, 0);
    const result = evaluate_round_physics({ vectors: [v, v, v, v, v, v] });
    expect(result.telemetry.flags).toContain("STALL");
    expect(result.telemetry.stall_streak).toBe(4);
    expect(result.cue).toMatch(/critical stall/i);
    expect(result.cue).toMatch(/FORBIDDEN/);
    expect(result.cue).toMatch(/REQUIRED END STATE/);
    expect(result.cue).not.toMatch(/persistent stall/i);
  });

  it("keeps the first-stall cue at the base tier with streak 1", () => {
    const v = unit(1, 0);
    const result = evaluate_round_physics({ vectors: [unit(0.8, 0.6), v, v] });
    expect(result.telemetry.stall_streak).toBe(1);
    expect(result.cue).toMatch(/Scene momentum check:/i);
    expect(result.cue).not.toMatch(/repeated|persistent/i);
  });

  it("suppresses FUTURE_APPROACH jitter refire until alignment drops <= 0.755", () => {
    const future = [unit(1, 0)];

    // Fires on initial crossing > 0.785
    const initial = evaluate_round_physics({ vectors: [with_dot(0.7), with_dot(0.82)], future_vectors: future });
    expect(initial.telemetry.flags).toContain("FUTURE_APPROACH");

    // Dip only to 0.77 stays disarmed -> recross to 0.81 must NOT refire
    const jitter = evaluate_round_physics({ vectors: [with_dot(0.82), with_dot(0.77), with_dot(0.81)], future_vectors: future });
    expect(jitter.telemetry.future_alignment).toBeCloseTo(0.81, 4);
    expect(jitter.telemetry.flags).not.toContain("FUTURE_APPROACH");

    // Dip to 0.75 re-arms -> recross to 0.81 FIRES again
    const rearmed = evaluate_round_physics({ vectors: [with_dot(0.82), with_dot(0.75), with_dot(0.81)], future_vectors: future });
    expect(rearmed.telemetry.flags).toContain("FUTURE_APPROACH");
  });

  it("normalizes unnormalized input vectors at entry", () => {
    const raw = evaluate_round_physics({ vectors: [new Float32Array([5, 0, 0]), new Float32Array([0, 3, 0])], future_vectors: [new Float32Array([0, 7, 0])] });
    expect(raw.telemetry.step_distance).toBeCloseTo(1, 5);
    expect(raw.telemetry.stagnation).toBeCloseTo(0, 5);
    expect(raw.telemetry.future_alignment).toBeCloseTo(1, 5);
    expect(raw.telemetry.flags).toContain("FUTURE_APPROACH");
  });
});
