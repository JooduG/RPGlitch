/**
 * src/simulation/physics.js
 * ============================================================================
 * 🌊 STATELESS VECTOR PHYSICS, 2D SENSORY & COUPLED WAVE (Rank 1, pure simulation)
 * ============================================================================
 *
 * Stateless round-level narrative physics evaluated on the fly from the last
 * <= 8 causal rounds so retry(), edits, and continue_turn() require zero
 * rollback logic.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, no Svelte runes, no IndexedDB, no DOM.
 * - Imports only Rank 0 (`@utils`).
 * ============================================================================
 */

import { clamp, cosine_similarity } from "@utils";

export const SENSORY_POLES = Object.freeze({
  space: Object.freeze({
    low: "Environment: observing architecture, walls, light, weather, air, metal, rooms, objects, surroundings without physical contact between people.",
    high: "Interpersonal: two people touching, gripping, leaning close together, eyes meeting, breath on skin, direct bodily contact between characters.",
  }),
  weight: Object.freeze({
    low: "Ease: safe comfortable refuge, relaxed calm, low stakes, gentle relief, peaceful unhurried breathing room.",
    high: "Pressure: immediate peril, threat, struggle, force, dominance, crisis, confrontation, high-stakes danger.",
  }),
});

export const NEUTRAL_CALIBRATION_SAMPLES = Object.freeze([
  "Rain streaks down the iron windowpanes of the realm as the traveler adjusts a damp coat and watches the companion cross the dim floor.",
  "Steam drifts past the brass pipes in the realm while the companion checks a worn satchel and the traveler studies the doorway.",
  "Warm lantern light flickers across the stone table of the realm as the traveler pours tea and the companion leans back in a chair.",
  "Footsteps echo faintly along the tiled corridor of the realm while the companion pockets a key and the traveler glances down the hall.",
]);

function dot(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function normalize_vec(vec) {
  if (!vec || !vec.length) return new Float32Array(0);
  const out = new Float32Array(vec.length);
  let sum_sq = 0;
  for (let i = 0; i < vec.length; i++) sum_sq += vec[i] * vec[i];
  const norm = Math.sqrt(sum_sq);
  if (norm === 0) return out;
  for (let i = 0; i < vec.length; i++) out[i] = vec[i] / norm;
  return out;
}

function mean_vec(vecs) {
  if (!Array.isArray(vecs) || vecs.length === 0) return new Float32Array(0);
  const len = vecs[0]?.length || 0;
  const out = new Float32Array(len);
  if (len === 0) return out;
  for (const v of vecs) {
    if (!v || v.length !== len) continue;
    for (let i = 0; i < len; i++) out[i] += v[i];
  }
  for (let i = 0; i < len; i++) out[i] /= vecs.length;
  return out;
}

function sub_vec(a, b) {
  if (!a || !b || a.length !== b.length) return new Float32Array(0);
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = a[i] - b[i];
  return out;
}

/**
 * Pairs chronological `user` and `ai` turns into causal rounds, excluding
 * `fractal` and `system`/telemetry entries.
 *
 * @param {Array<any>} [history=[]]
 * @param {number} [max_rounds=8]
 * @returns {Array<{ index: number, user: any | null, ai: any | null }>}
 */
export function pair_causal_rounds(history = [], max_rounds = 8) {
  if (!Array.isArray(history) || history.length === 0) return [];

  const kept = history.filter((h) => (h?.role === "user" || h?.role === "ai") && typeof h.text === "string" && h.text.trim());
  const rounds = [];
  let i = 0;

  while (i < kept.length) {
    const cur = kept[i];
    if (cur.role === "ai") {
      rounds.push({ index: rounds.length, user: null, ai: cur });
      i++;
      continue;
    }

    const next = kept[i + 1];
    if (next && next.role === "ai") {
      rounds.push({ index: rounds.length, user: cur, ai: next });
      i += 2;
    } else {
      rounds.push({ index: rounds.length, user: cur, ai: null });
      i++;
    }
  }

  return rounds.slice(-Math.max(1, max_rounds));
}

/**
 * Builds unit-normalized 2D sensory axes and neutral calibration zeros.
 *
 * @param {{ space_lo: Float32Array | number[], space_hi: Float32Array | number[], weight_lo: Float32Array | number[], weight_hi: Float32Array | number[] }} pole_vectors
 * @param {Array<Float32Array | number[]>} neutral_vectors
 */
export function build_sensory_basis(pole_vectors, neutral_vectors) {
  const space_axis = normalize_vec(sub_vec(pole_vectors.space_hi, pole_vectors.space_lo));
  const weight_axis = normalize_vec(sub_vec(pole_vectors.weight_hi, pole_vectors.weight_lo));
  const neutral_center = normalize_vec(mean_vec(neutral_vectors));
  const space_zero = dot(neutral_center, space_axis);
  const weight_zero = dot(neutral_center, weight_axis);
  return Object.freeze({ space_axis, weight_axis, neutral_center, space_zero, weight_zero });
}

/**
 * Asymmetric exponential step with a minimum 1-point restoring pull.
 */
export function step_asymmetric(current, target, baseline = 50, alpha_push = 0.35, alpha_settle = 0.15) {
  const diff = target - current;
  if (diff === 0) return clamp(current, 5, 95);
  const moving_away = Math.abs(target - baseline) > Math.abs(current - baseline);
  const step = Math.sign(diff) * Math.ceil(Math.abs(diff) * (moving_away ? alpha_push : alpha_settle));
  return clamp(current + step, 5, 95);
}

/**
 * Evaluates stateless round-level vector physics, 2D sensory state, coupled
 * wave, camera bias, and priority-ordered steering cue.
 */
export function evaluate_round_physics({ rounds = [], round_vectors = [], sensory_basis, future_vector = null, world_vector = null, user_name = "" }) {
  if (!sensory_basis || !Array.isArray(rounds) || rounds.length === 0 || round_vectors.length !== rounds.length) {
    return { cue: "", telemetry: null };
  }

  const GAIN = 200;
  let space = 50;
  let weight = 50;
  let charge = 25;
  let saturation = 0;

  let completed_charge = charge;
  let completed_saturation = saturation;
  let completed_last_idx = -1;

  for (let i = 0; i < rounds.length; i++) {
    const v = round_vectors[i];
    const step_dist_i = i > 0 ? 1 - dot(v, round_vectors[i - 1]) : null;

    const space_tgt = clamp(Math.round(50 + (dot(v, sensory_basis.space_axis) - sensory_basis.space_zero) * GAIN), 5, 95);
    const weight_tgt = clamp(Math.round(50 + (dot(v, sensory_basis.weight_axis) - sensory_basis.weight_zero) * GAIN), 5, 95);

    space = step_asymmetric(space, space_tgt, 50, 0.35, 0.15);
    weight = step_asymmetric(weight, weight_tgt, 50, 0.35, 0.15);

    const step_boost = i > 0 ? Math.max(0, (step_dist_i - 0.1) * 100) : 0;
    const heat = clamp(22 + Math.max(0, weight_tgt - 50) * 1.25 + Math.max(0, space_tgt - 50) * 0.75 + step_boost, 10, 95);

    charge = step_asymmetric(charge, clamp(Math.round(heat - saturation * 0.45), 10, 95), 25, 0.4, 0.2);
    saturation = charge >= 56 ? clamp(saturation + Math.round((charge - 50) * 1.1), 0, 100) : clamp(saturation - 7, 0, 100);

    if (rounds[i]?.ai) {
      completed_charge = charge;
      completed_saturation = saturation;
      completed_last_idx = i;
    }
  }

  const last = rounds.length - 1;
  const v = round_vectors[last];
  const step_dist = last > 0 ? 1 - dot(v, round_vectors[last - 1]) : null;
  const stagnation = last > 0 ? dot(v, normalize_vec(mean_vec(round_vectors.slice(Math.max(0, last - 3), last)))) : null;
  const curvature = last >= 2 ? cosine_similarity(sub_vec(v, round_vectors[last - 1]), sub_vec(round_vectors[last - 1], round_vectors[last - 2])) : null;
  const future_pull = future_vector ? dot(v, future_vector) : null;
  const world_drift = world_vector ? 1 - dot(v, world_vector) : null;

  const completed_rounds = rounds.filter((r) => Boolean(r?.ai)).length;
  const flags = [];
  if (completed_rounds >= 2 && stagnation !== null && stagnation > 0.93 && step_dist !== null && step_dist < 0.08) {
    flags.push("TRUE_STALL");
  }
  if (step_dist !== null && step_dist > 0.16) flags.push("SCENE_SHIFT");
  if (future_pull !== null && future_pull > 0.805) flags.push("FUTURE_HIT");

  let phase =
    saturation >= 24 && charge < 62 ? "Afterglow"
    : charge >= 64 ? "Peak"
    : charge >= 48 ? "Rising"
    : "Calm";

  // Pre-turn carryover: if the final round is an incomplete user turn that didn't
  // break the scene, evaluate TRUE_STALL and Afterglow on the completed rounds.
  if (!rounds[last]?.ai && completed_last_idx >= 0 && (step_dist === null || step_dist <= 0.14)) {
    if (completed_last_idx >= 1) {
      const comp_v = round_vectors[completed_last_idx];
      const comp_step = 1 - dot(comp_v, round_vectors[completed_last_idx - 1]);
      const comp_stag = dot(comp_v, normalize_vec(mean_vec(round_vectors.slice(Math.max(0, completed_last_idx - 3), completed_last_idx))));
      if (comp_stag > 0.93 && comp_step < 0.08 && !flags.includes("TRUE_STALL")) {
        flags.push("TRUE_STALL");
      }
    }
    if (completed_saturation >= 24 && completed_charge < 62) {
      phase = "Afterglow";
    }
  }

  const ai_text = rounds[last]?.ai?.text || "";
  const user_first = String(user_name || "")
    .trim()
    .split(/\s+/)[0]
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const social_re = user_first ? new RegExp(`\\b(you|your|yours|${user_first})\\b`, "i") : /\b(you|your|yours)\b/i;
  const has_social = /"[^"]+"|“[^”]+”/.test(ai_text) || social_re.test(ai_text);
  const camera_bias = has_social && space >= 64 ? "story_character" : "story_scene";

  let cue = "";
  if (flags.includes("TRUE_STALL")) {
    cue =
      "Scene momentum check: The exchange is looping in place — introduce a concrete physical shift, interruption, or environmental friction from the setting to move the beat forward.";
  } else if (phase === "Afterglow") {
    cue = "Pacing check: Let the high-charge moment settle — linger briefly on physical aftermath, breath, and quiet consequences before escalating again.";
  } else if (flags.includes("FUTURE_HIT")) {
    cue = "Trajectory check: The scene is converging on an active future thread — let the looming pressure or turning point surface naturally.";
  }

  return { cue, telemetry: { space, weight, charge, saturation, phase, step_dist, stagnation, curvature, future_pull, world_drift, flags, camera_bias } };
}

/**
 * Determines whether to dispatch an automatic post-turn image beat.
 */
export function resolve_image_beat({ telemetry, ai_prose = "", turn_round = 0, last_image_beat_round = -1, cooldown = 3 } = {}) {
  if (!telemetry) return { active: false };
  if (turn_round - last_image_beat_round < cooldown) return { active: false };
  if (String(ai_prose || "").trim().length < 120) return { active: false };

  const flags = Array.isArray(telemetry.flags) ? telemetry.flags : [];
  const triggered = flags.includes("SCENE_SHIFT") || flags.includes("FUTURE_HIT") || telemetry.phase === "Peak";
  if (!triggered) return { active: false };

  const tier = telemetry.camera_bias === "story_character" ? "story_character" : "story_scene";
  const subject = tier === "story_scene" ? "fractal" : "ai";
  return { active: true, tier, subject, next_image_beat_round: turn_round };
}
