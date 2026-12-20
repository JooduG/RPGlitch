/**
 * src/simulation/physics.js
 * ============================================================================
 * 🌊 STATELESS VECTOR PHYSICS (Rank 1, pure simulation)
 * ============================================================================
 *
 * Stateless round-level narrative movement and future alignment evaluated on
 * the fly from the last <= 8 rounds so retry(), edits, and continue_turn()
 * require zero rollback logic.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, zero imports, no Svelte runes, no
 *   IndexedDB, no DOM.
 * ============================================================================
 */

function dot(left, right) {
  if (!left || !right || left.length !== right.length) return 0;
  let sum = 0;
  for (let i = 0; i < left.length; i++) sum += left[i] * right[i];
  return sum;
}

function normalize_vector(vector) {
  if (!vector || !vector.length) return new Float32Array(0);
  const out = new Float32Array(vector.length);
  let sum_of_squares = 0;
  for (let i = 0; i < vector.length; i++) sum_of_squares += vector[i] * vector[i];
  const norm = Math.sqrt(sum_of_squares);
  if (norm === 0) return out;
  for (let i = 0; i < vector.length; i++) out[i] = vector[i] / norm;
  return out;
}

function mean_vector(vectors) {
  if (!Array.isArray(vectors) || vectors.length === 0) return new Float32Array(0);
  const length = vectors[0]?.length || 0;
  const out = new Float32Array(length);
  if (length === 0) return out;
  for (const vector of vectors) {
    if (!vector || vector.length !== length) continue;
    for (let i = 0; i < length; i++) out[i] += vector[i];
  }
  for (let i = 0; i < length; i++) out[i] /= vectors.length;
  return out;
}

/**
 * Pairs chronological `user` and `ai` turns into rounds, excluding `fractal`
 * and `system`/telemetry entries.
 *
 * @param {Array<any>} [history=[]]
 * @param {number} [max_rounds=8]
 * @returns {Array<{ index: number, user: any | null, ai: any | null }>}
 */
export function pair_rounds(history = [], max_rounds = 8) {
  if (!Array.isArray(history) || history.length === 0) return [];

  const kept = history.filter((h) => (h?.role === "user" || h?.role === "ai") && typeof h.text === "string" && h.text.trim());
  const rounds = [];
  let i = 0;

  while (i < kept.length) {
    const current = kept[i];
    if (current.role === "ai") {
      rounds.push({ index: rounds.length, user: null, ai: current });
      i++;
      continue;
    }

    const next = kept[i + 1];
    if (next && next.role === "ai") {
      rounds.push({ index: rounds.length, user: current, ai: next });
      i += 2;
    } else {
      rounds.push({ index: rounds.length, user: current, ai: null });
      i++;
    }
  }

  return rounds.slice(-Math.max(1, max_rounds));
}

/**
 * Evaluates stateless round-level movement, future alignment, and
 * priority-ordered steering cue.
 */
export function evaluate_round_physics({ rounds = [], round_vectors = [], future_vectors = [] } = {}) {
  if (!Array.isArray(rounds) || rounds.length === 0 || round_vectors.length !== rounds.length) {
    return { cue: "", telemetry: null };
  }

  let last_completed_index = -1;
  let completed_rounds = 0;
  for (let i = 0; i < rounds.length; i++) {
    if (rounds[i]?.ai) {
      last_completed_index = i;
      completed_rounds++;
    }
  }

  const vectors = round_vectors.map((round_vector) => normalize_vector(round_vector));
  const normalized_futures =
    Array.isArray(future_vectors) ? future_vectors.map((vector) => normalize_vector(vector)).filter((vector) => vector.length > 0) : [];

  const max_alignment = (vector) => {
    if (normalized_futures.length === 0) return null;
    let best = -Infinity;
    for (const target of normalized_futures) {
      const score = dot(vector, target);
      if (score > best) best = score;
    }
    return best;
  };

  const last = rounds.length - 1;
  const current_vector = vectors[last];
  const step_distance = last > 0 ? 1 - dot(current_vector, vectors[last - 1]) : null;
  const stagnation = last > 0 ? dot(current_vector, normalize_vector(mean_vector(vectors.slice(Math.max(0, last - 3), last)))) : null;
  const future_alignment = max_alignment(current_vector);
  const previous_future_alignment = last > 0 ? max_alignment(vectors[last - 1]) : null;

  const flags = [];
  if (completed_rounds >= 3 && stagnation !== null && stagnation > 0.93 && step_distance !== null && step_distance < 0.08) {
    flags.push("STALL");
  }
  if (future_alignment !== null && future_alignment > 0.805 && (previous_future_alignment === null || previous_future_alignment <= 0.805)) {
    flags.push("FUTURE_APPROACH");
  }

  // Pre-turn carryover: if the final round is an incomplete user turn that didn't
  // break the scene, evaluate STALL on the last completed round.
  if (
    !rounds[last]?.ai &&
    completed_rounds >= 3 &&
    last_completed_index >= 1 &&
    (step_distance === null || step_distance <= 0.1) &&
    (stagnation === null || stagnation > 0.9)
  ) {
    const completed_vector = vectors[last_completed_index];
    const completed_step_distance = 1 - dot(completed_vector, vectors[last_completed_index - 1]);
    const completed_stagnation = dot(
      completed_vector,
      normalize_vector(mean_vector(vectors.slice(Math.max(0, last_completed_index - 3), last_completed_index))),
    );
    if (completed_stagnation > 0.93 && completed_step_distance < 0.08 && !flags.includes("STALL")) {
      flags.push("STALL");
    }
  }

  let cue = "";
  if (flags.includes("STALL")) {
    cue =
      "Scene momentum check: The exchange is looping in place — introduce a concrete physical shift, interruption, or environmental friction from the setting to move the beat forward.";
  } else if (flags.includes("FUTURE_APPROACH")) {
    cue = "Future check: The scene is converging on an active future thread — let the looming pressure or turning point surface naturally.";
  }

  return { cue, telemetry: { step_distance, stagnation, future_alignment, flags } };
}
