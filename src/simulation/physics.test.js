import { describe, expect, it } from "vitest";
import { evaluate_round_physics, pair_causal_rounds } from "./physics.js";

function unit(x, y, z = 0) {
  const norm = Math.hypot(x, y, z) || 1;
  return new Float32Array([x / norm, y / norm, z / norm]);
}

describe("pair_causal_rounds", () => {
  it("returns empty array for empty or non-array input", () => {
    expect(pair_causal_rounds([])).toEqual([]);
    expect(pair_causal_rounds(null)).toEqual([]);
  });

  it("pairs user and ai turns while ignoring fractal and blank entries", () => {
    const history = [
      { role: "fractal", text: "Rain falls." },
      { role: "user", text: "Hello" },
      { role: "ai", text: "Hi there." },
      { role: "user", text: "   " },
      { role: "user", text: "Step closer." },
    ];
    const rounds = pair_causal_rounds(history);
    expect(rounds).toHaveLength(2);
    expect(rounds[0].user?.text).toBe("Hello");
    expect(rounds[0].ai?.text).toBe("Hi there.");
    expect(rounds[1].user?.text).toBe("Step closer.");
    expect(rounds[1].ai).toBeNull();
  });

  it("handles leading AI turn and enforces max_rounds cap", () => {
    const history = [
      { role: "ai", text: "Opening." },
      { role: "user", text: "U1" },
      { role: "ai", text: "A1" },
      { role: "user", text: "U2" },
      { role: "ai", text: "A2" },
    ];
    const all = pair_causal_rounds(history, 8);
    expect(all).toHaveLength(3);
    expect(all[0].user).toBeNull();
    expect(all[0].ai?.text).toBe("Opening.");

    const capped = pair_causal_rounds(history, 2);
    expect(capped).toHaveLength(2);
    expect(capped[0].ai?.text).toBe("A1");
    expect(capped[1].ai?.text).toBe("A2");
  });
});

describe("evaluate_round_physics", () => {
  it("returns empty cue and null telemetry on empty or mismatched inputs", () => {
    expect(evaluate_round_physics({ rounds: [], round_vectors: [] })).toEqual({ cue: "", telemetry: null });
    expect(evaluate_round_physics({ rounds: [{ user: null, ai: { text: "a" } }], round_vectors: [] })).toEqual({ cue: "", telemetry: null });
  });

  it("computes step_dist, stagnation, and future_pull on completed rounds", () => {
    const rounds = [
      { user: { text: "u1" }, ai: { text: "a1" } },
      { user: { text: "u2" }, ai: { text: "a2" } },
    ];
    const result = evaluate_round_physics({ rounds, round_vectors: [unit(1, 0), unit(0, 1)], future_vector: unit(0, 1) });
    expect(result.telemetry.step_dist).toBeCloseTo(1, 5);
    expect(result.telemetry.stagnation).toBeCloseTo(0, 5);
    expect(result.telemetry.future_pull).toBeCloseTo(1, 5);
    expect(result.telemetry.flags).toContain("FUTURE_HIT");
    expect(result.cue).toMatch(/Trajectory check/i);
  });

  it("triggers TRUE_STALL when completed_rounds >= 2 and prioritizes it over FUTURE_HIT", () => {
    const rounds = [
      { user: { text: "u1" }, ai: { text: "a1" } },
      { user: { text: "u2" }, ai: { text: "a2" } },
    ];
    const v = unit(1, 0);
    const result = evaluate_round_physics({ rounds, round_vectors: [v, v], future_vector: v });
    expect(result.telemetry.flags).toContain("TRUE_STALL");
    expect(result.telemetry.flags).toContain("FUTURE_HIT");
    expect(result.cue).toMatch(/Scene momentum check/i);
  });

  it("carries TRUE_STALL across an incomplete user turn when completed_rounds >= 2 and step_dist <= 0.14", () => {
    const rounds = [
      { user: { text: "u1" }, ai: { text: "a1" } },
      { user: { text: "u2" }, ai: { text: "a2" } },
      { user: { text: "u3" }, ai: null },
    ];
    const result = evaluate_round_physics({ rounds, round_vectors: [unit(1, 0), unit(1, 0), unit(1, 0.3)] });
    expect(result.telemetry.step_dist).toBeLessThanOrEqual(0.14);
    expect(result.telemetry.flags).toContain("TRUE_STALL");
  });

  it("does not trigger TRUE_STALL carryover when completed_rounds < 2 even if completed_last_idx >= 1", () => {
    const rounds = [
      { user: { text: "u0" }, ai: null },
      { user: { text: "u1" }, ai: { text: "a1" } },
      { user: { text: "u2" }, ai: null },
    ];
    const v = unit(1, 0);
    const result = evaluate_round_physics({ rounds, round_vectors: [v, v, v] });
    expect(result.telemetry.flags).not.toContain("TRUE_STALL");
  });

  it("normalizes unnormalized input vectors at entry", () => {
    const rounds = [
      { user: { text: "u1" }, ai: { text: "a1" } },
      { user: { text: "u2" }, ai: { text: "a2" } },
    ];
    const raw = evaluate_round_physics({
      rounds,
      round_vectors: [new Float32Array([5, 0, 0]), new Float32Array([0, 3, 0])],
      future_vector: new Float32Array([0, 7, 0]),
    });
    expect(raw.telemetry.step_dist).toBeCloseTo(1, 5);
    expect(raw.telemetry.stagnation).toBeCloseTo(0, 5);
    expect(raw.telemetry.future_pull).toBeCloseTo(1, 5);
    expect(raw.telemetry.flags).toContain("FUTURE_HIT");
  });
});
