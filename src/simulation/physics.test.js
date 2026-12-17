import { describe, expect, it } from "vitest";
import { build_sensory_basis, evaluate_round_physics, pair_causal_rounds, resolve_image_beat, step_asymmetric } from "./physics.js";

function unit(x, y, z = 0) {
  const norm = Math.sqrt(x * x + y * y + z * z) || 1;
  return new Float32Array([x / norm, y / norm, z / norm]);
}

describe("pair_causal_rounds", () => {
  it("pairs opening AI as Round 0, pairs user+ai, excludes fractal/system, and caps window", () => {
    const history = [
      { role: "fractal", text: "Prologue" },
      { role: "ai", text: "Opening AI" },
      { role: "system", text: "Telemetry" },
      { role: "user", text: "U1" },
      { role: "ai", text: "A1" },
      { role: "user", text: "U2" },
      { role: "ai", text: "A2" },
      { role: "user", text: "U3" },
    ];
    const rounds = pair_causal_rounds(history, 3);
    expect(rounds).toHaveLength(3);
    expect(rounds[0].user?.text).toBe("U1");
    expect(rounds[0].ai?.text).toBe("A1");
    expect(rounds[2].user?.text).toBe("U3");
    expect(rounds[2].ai).toBeNull();

    const with_opening = pair_causal_rounds(history, 8);
    expect(with_opening[0]).toEqual({ index: 0, user: null, ai: { role: "ai", text: "Opening AI" } });
  });
});

describe("step_asymmetric", () => {
  it("pushes faster away from baseline than it settles, guarantees >=1pt pull, and clamps to [5, 95]", () => {
    expect(step_asymmetric(50, 80, 50, 0.35, 0.15)).toBe(61);
    expect(step_asymmetric(80, 50, 50, 0.35, 0.15)).toBe(75);
    expect(step_asymmetric(52, 50, 50, 0.35, 0.15)).toBe(51);
    expect(step_asymmetric(95, 120, 50, 0.35, 0.15)).toBe(95);
    expect(step_asymmetric(5, 0, 50, 0.35, 0.15)).toBe(5);
  });
});

describe("evaluate_round_physics", () => {
  const basis = build_sensory_basis({ space_lo: unit(-1, 0, 0), space_hi: unit(1, 0, 0), weight_lo: unit(0, -1, 0), weight_hi: unit(0, 1, 0) }, [
    unit(0, 0, 1),
  ]);

  it("detects TRUE_STALL and emits momentum cue", () => {
    const rounds = [
      { index: 0, user: { text: "u1" }, ai: { text: "a1" } },
      { index: 1, user: { text: "u2" }, ai: { text: "a2" } },
      { index: 2, user: { text: "u3" }, ai: { text: "a3" } },
    ];
    const v = unit(0, 0, 1);
    const { cue, telemetry } = evaluate_round_physics({ rounds, round_vectors: [v, v, v], sensory_basis: basis });
    expect(telemetry.flags).toContain("TRUE_STALL");
    expect(cue).toContain("Scene momentum check:");
  });

  it("reports curvature telemetry without emitting PING_PONG or a momentum cue", () => {
    const rounds = [
      { index: 0, user: { text: "u1" }, ai: { text: "a1" } },
      { index: 1, user: { text: "u2" }, ai: { text: "a2" } },
      { index: 2, user: { text: "u3" }, ai: { text: "a3" } },
    ];
    const round_vectors = [unit(1, 0, 0), unit(0, 1, 0), unit(1, 0, 0)];
    const { cue, telemetry } = evaluate_round_physics({ rounds, round_vectors, sensory_basis: basis });
    expect(telemetry.curvature).toBeLessThan(-0.45);
    expect(telemetry.flags).not.toContain("PING_PONG");
    expect(cue).not.toContain("Scene momentum check:");
  });

  it("detects SCENE_SHIFT and FUTURE_HIT and returns empty cue when normal", () => {
    const rounds = [
      { index: 0, user: { text: "u1" }, ai: { text: "a1" } },
      { index: 1, user: { text: "u2" }, ai: { text: "a2" } },
    ];
    const round_vectors = [unit(0, 0, 1), unit(0.6, 0, 0.8)];
    const { cue, telemetry } = evaluate_round_physics({ rounds, round_vectors, sensory_basis: basis, future_vector: unit(0.6, 0, 0.8) });
    expect(telemetry.flags).toContain("SCENE_SHIFT");
    expect(telemetry.flags).toContain("FUTURE_HIT");
    expect(cue).toContain("Trajectory check:");

    const normal = evaluate_round_physics({
      rounds: [{ index: 0, user: { text: "u1" }, ai: { text: "a1" } }],
      round_vectors: [unit(0, 0, 1)],
      sensory_basis: basis,
    });
    expect(normal.cue).toBe("");
  });

  it("transitions to Afterglow after sustained high charge, calibrates FUTURE_HIT (> 0.805), and carries pre-turn TRUE_STALL", () => {
    const rounds = Array.from({ length: 7 }, (_, i) => ({ index: i, user: { text: "u" }, ai: { text: i < 6 ? '"Hey!" she said.' : "The room went quiet." } }));
    const round_vectors = [unit(1, 1, 0), unit(1, 1, 0), unit(1, 1, 0), unit(1, 1, 0), unit(1, 1, 0), unit(1, 1, 0), unit(0, -1, 0)];
    const { telemetry } = evaluate_round_physics({ rounds, round_vectors, sensory_basis: basis, user_name: "Alice" });
    expect(telemetry.saturation).toBeGreaterThanOrEqual(24);
    expect(telemetry.camera_bias).toBe("story_scene");

    const pre_turn_rounds = [
      { index: 0, user: { text: "u1" }, ai: { text: "a1" } },
      { index: 1, user: { text: "u2" }, ai: { text: "a2" } },
      { index: 2, user: { text: "u3" }, ai: null },
    ];
    const v = unit(0, 0, 1);
    const carried = evaluate_round_physics({ rounds: pre_turn_rounds, round_vectors: [v, v, v], sensory_basis: basis });
    expect(carried.telemetry.flags).toContain("TRUE_STALL");
    expect(carried.cue).toContain("Scene momentum check:");

    const broken = evaluate_round_physics({
      rounds: pre_turn_rounds,
      round_vectors: [v, v, unit(0.6, 0, 0.8)],
      sensory_basis: basis,
      future_vector: unit(0.58, 0, 0.81),
    });
    expect(broken.telemetry.flags).not.toContain("TRUE_STALL");
    expect(broken.telemetry.flags).toContain("FUTURE_HIT");
  });
});

describe("resolve_image_beat", () => {
  const long_prose = "A".repeat(140);

  it("respects cooldown and minimum prose length", () => {
    const telemetry = { flags: ["SCENE_SHIFT"], phase: "Rising", camera_bias: "story_scene" };
    expect(resolve_image_beat({ telemetry, ai_prose: long_prose, turn_round: 3, last_image_beat_round: 1, cooldown: 3 }).active).toBe(false);
    expect(resolve_image_beat({ telemetry, ai_prose: "too short", turn_round: 5, last_image_beat_round: 1, cooldown: 3 }).active).toBe(false);
  });

  it("routes story_character to ai and story_scene to fractal", () => {
    const char_beat = resolve_image_beat({
      telemetry: { flags: ["FUTURE_HIT"], phase: "Peak", camera_bias: "story_character" },
      ai_prose: long_prose,
      turn_round: 5,
      last_image_beat_round: 1,
    });
    expect(char_beat).toEqual({ active: true, tier: "story_character", subject: "ai", next_image_beat_round: 5 });

    const scene_beat = resolve_image_beat({
      telemetry: { flags: [], phase: "Peak", camera_bias: "story_scene" },
      ai_prose: long_prose,
      turn_round: 5,
      last_image_beat_round: 1,
    });
    expect(scene_beat).toEqual({ active: true, tier: "story_scene", subject: "fractal", next_image_beat_round: 5 });
  });
});
