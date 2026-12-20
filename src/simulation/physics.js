/**
 * src/simulation/physics.js
 * ============================================================================
 * 🌊 STATELESS VECTOR PHYSICS (Rank 1, pure simulation)
 * ============================================================================
 *
 * Stateless round-level narrative movement and trajectory pull evaluated on
 * the fly from the last <= 8 causal rounds so retry(), edits, and
 * continue_turn() require zero rollback logic.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, zero imports, no Svelte runes, no
 *   IndexedDB, no DOM.
 * ============================================================================
 */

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
 * Evaluates stateless round-level movement, trajectory pull, and
 * priority-ordered steering cue.
 */
export function evaluate_round_physics({ rounds = [], round_vectors = [], future_vector = null } = {}) {
  if (!Array.isArray(rounds) || rounds.length === 0 || round_vectors.length !== rounds.length) {
    return { cue: "", telemetry: null };
  }

  let completed_last_idx = -1;
  let completed_rounds = 0;
  for (let i = 0; i < rounds.length; i++) {
    if (rounds[i]?.ai) {
      completed_last_idx = i;
      completed_rounds++;
    }
  }

  const vecs = round_vectors.map((rv) => normalize_vec(rv));
  const norm_future = future_vector ? normalize_vec(future_vector) : null;

  const last = rounds.length - 1;
  const v = vecs[last];
  const step_dist = last > 0 ? 1 - dot(v, vecs[last - 1]) : null;
  const stagnation = last > 0 ? dot(v, normalize_vec(mean_vec(vecs.slice(Math.max(0, last - 3), last)))) : null;
  const future_pull = norm_future ? dot(v, norm_future) : null;

  const flags = [];
  if (completed_rounds >= 2 && stagnation !== null && stagnation > 0.93 && step_dist !== null && step_dist < 0.08) {
    flags.push("TRUE_STALL");
  }
  if (future_pull !== null && future_pull > 0.805) {
    flags.push("FUTURE_HIT");
  }

  // Pre-turn carryover: if the final round is an incomplete user turn that didn't
  // break the scene, evaluate TRUE_STALL on the last completed round.
  if (!rounds[last]?.ai && completed_rounds >= 2 && completed_last_idx >= 1 && (step_dist === null || step_dist <= 0.14)) {
    const comp_v = vecs[completed_last_idx];
    const comp_step = 1 - dot(comp_v, vecs[completed_last_idx - 1]);
    const comp_stag = dot(comp_v, normalize_vec(mean_vec(vecs.slice(Math.max(0, completed_last_idx - 3), completed_last_idx))));
    if (comp_stag > 0.93 && comp_step < 0.08 && !flags.includes("TRUE_STALL")) {
      flags.push("TRUE_STALL");
    }
  }

  let cue = "";
  if (flags.includes("TRUE_STALL")) {
    cue =
      "Scene momentum check: The exchange is looping in place — introduce a concrete physical shift, interruption, or environmental friction from the setting to move the beat forward.";
  } else if (flags.includes("FUTURE_HIT")) {
    cue = "Trajectory check: The scene is converging on an active future thread — let the looming pressure or turning point surface naturally.";
  }

  return { cue, telemetry: { step_dist, stagnation, future_pull, flags } };
}
