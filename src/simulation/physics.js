/**
 * src/simulation/physics.js
 * ============================================================================
 * 🌊 STATELESS VECTOR PHYSICS (Rank 1, pure simulation)
 * ============================================================================
 *
 * Stateless same-speaker narrative movement and future alignment evaluated on
 * the fly from the last <= 8 turns (`user <-> user` pre-turn, `ai <-> ai`
 * post-turn) so retry(), edits, and continue_turn() require zero rollback logic.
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
 * Selects chronological non-empty turns for a single speaker (`"user"` or `"ai"`).
 *
 * @param {Array<any>} [history=[]]
 * @param {"user" | "ai"} [role="ai"]
 * @param {number} [max_turns=8]
 * @returns {Array<any>}
 */
export function select_speaker_turns(history = [], role = "ai", max_turns = 8) {
  if (!Array.isArray(history) || history.length === 0) return [];
  const kept = history.filter((h) => h?.role === role && typeof h.text === "string" && h.text.trim());
  return kept.slice(-Math.max(1, max_turns));
}

const FUTURE_FIRE_THRESHOLD = 0.785;
const FUTURE_REARM_THRESHOLD = 0.755;
const STALL_STAGNATION_THRESHOLD = 0.88;
const STALL_STEP_THRESHOLD = 0.16;

/**
 * Counts trailing same-speaker suffixes that each satisfy the STALL
 * condition, scanning newest-to-oldest. Stateless: derived purely from the
 * supplied vectors so retry/edit/continue need no rollback bookkeeping.
 * @param {Array<Float32Array>} normalized_vectors
 * @returns {number}
 */
function stall_suffix_streak(normalized_vectors) {
  let streak = 0;
  for (let end = normalized_vectors.length - 1; end >= 2; end--) {
    const window = normalized_vectors.slice(Math.max(0, end - 7), end + 1);
    if (window.length < 3) break;
    const current = window[window.length - 1];
    const step = 1 - dot(current, window[window.length - 2]);
    const stagnation = dot(current, normalize_vector(mean_vector(window.slice(Math.max(0, window.length - 4), window.length - 1))));
    if (stagnation > STALL_STAGNATION_THRESHOLD && step < STALL_STEP_THRESHOLD) streak++;
    else break;
  }
  return streak;
}

/**
 * Evaluates stateless same-speaker movement, future alignment with hysteresis
 * cooldown, and priority-ordered steering cue.
 */
export function evaluate_round_physics({ vectors = [], future_vectors = [] } = {}) {
  if (!Array.isArray(vectors) || vectors.length === 0) {
    return { cue: "", telemetry: null };
  }

  const normalized_vectors = vectors.map((vector) => normalize_vector(vector));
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

  const last = normalized_vectors.length - 1;
  const current_vector = normalized_vectors[last];
  const step_distance = last > 0 ? 1 - dot(current_vector, normalized_vectors[last - 1]) : null;
  const stagnation = last > 0 ? dot(current_vector, normalize_vector(mean_vector(normalized_vectors.slice(Math.max(0, last - 3), last)))) : null;
  const future_alignment = max_alignment(current_vector);

  const flags = [];
  if (
    normalized_vectors.length >= 3 &&
    stagnation !== null &&
    stagnation > STALL_STAGNATION_THRESHOLD &&
    step_distance !== null &&
    step_distance < STALL_STEP_THRESHOLD
  ) {
    flags.push("STALL");
  }

  // Stateless hysteresis scan: fires on crossing > 0.785, stays disarmed until <= 0.755.
  if (normalized_futures.length > 0) {
    let armed = true;
    let triggered_now = false;
    for (let i = 0; i <= last; i++) {
      const score = max_alignment(normalized_vectors[i]);
      if (score === null) continue;
      if (armed && score > FUTURE_FIRE_THRESHOLD) {
        armed = false;
        if (i === last) triggered_now = true;
      } else if (!armed && score <= FUTURE_REARM_THRESHOLD) {
        armed = true;
      }
    }
    if (triggered_now) flags.push("FUTURE_APPROACH");
  }

  let cue = "";
  const stall_streak = stall_suffix_streak(normalized_vectors);
  if (flags.includes("STALL")) {
    if (stall_streak >= 4) {
      cue =
        "Scene momentum check (critical stall): The persistent-stall check was already ignored — the same arrangement is still looping. This turn breaks the loop; it does not describe it again. FORBIDDEN: holding the same physical arrangement, positions, or posture; restating the setting or the previous beat; repeating the previous turn's action or dialogue pattern; ending on another static hold. REQUIRED END STATE: by the final line the scene must be measurably different — new location or time, a new character/object/force on stage, the goal reversed or broken, or an irreversible action completed. Break the arrangement in the first paragraph.";
    } else if (stall_streak === 3) {
      cue =
        "Scene momentum check (persistent stall): The exchange has stalled repeatedly. You MUST change the scene state this turn: shift location or time, introduce a new character, object, or force, or reverse the current goal. Do not repeat the previous turn's physical action or dialogue pattern; a static continuation is a failed turn.";
    } else if (stall_streak === 2) {
      cue =
        "Scene momentum check (repeated stall): The exchange is still looping in place after the last momentum check. Break the current physical arrangement this turn — introduce a new element, interruption, or environmental change, and end on a changed situation rather than another static beat.";
    } else {
      cue =
        "Scene momentum check: The exchange is looping in place — introduce a concrete physical shift, interruption, or environmental friction from the setting to move the beat forward.";
    }
  } else if (flags.includes("FUTURE_APPROACH")) {
    cue = "Future check: The scene is converging on an active future thread — let the looming pressure or turning point surface naturally.";
  }

  return { cue, telemetry: { step_distance, stagnation, future_alignment, flags, stall_streak } };
}
