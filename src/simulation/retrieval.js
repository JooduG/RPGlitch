/**
 * src/simulation/retrieval.js
 * ============================================================================
 * 🧠 EPISODIC MEMORY RETRIEVAL & HYBRID RANKING (Rank 1, pure simulation)
 * ============================================================================
 *
 * Core Responsibilities:
 * - Memory extraction (`extract_memory_candidates`): parses `[KEY: text]`
 *   bracketed `past` memories with `is_origin` (`usr_`) and importance flags.
 * - Text sanitization & Int8 quantization (`sanitize_for_embedding`,
 *   `quantize_int8`, `dequantize_int8`): strips bracket/handle syntax before
 *   dense embedding and compresses 384-d vectors to Int8 (~189.5 KB / 500).
 * - Progressive hybrid ranking (`rank_memories`): Signal-Gated Weighted RRF
 *   (k = 15) fusing Tier 0 (BM25 + exact `@ENTITY_ID` overlap) and optional
 *   Tier 1 (z-score gated dense cosine similarity), with `is_origin` (1.5x)
 *   applied only to gated matches.
 * - Two-Tier Sieve RAG budgeting (`select_context_memories`): enforces
 *   guaranteed primary floors, then fills remaining token/character budget
 *   from gravity-weighted overflow pools.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, no Svelte runes, no IndexedDB, no DOM.
 * - Imports only Rank 0 (`@config`, `@definitions`, `@utils`).
 * ============================================================================
 */

import { CONTEXT_BUDGET, EMOTIONAL_WEIGHT } from "@config";
import { ENTITY_TAXONOMY, TEMPORAL_KEYS } from "@definitions";
import { cosine_similarity, count_tokens } from "@utils";

const TOTAL_FIELD_FLOORS_CHARACTERS = TEMPORAL_KEYS.reduce((sum, key) => sum + ENTITY_TAXONOMY[key].floor, 0);

const RRF_K = 15;
const BM25_K1 = 1.2;
const BM25_B = 0.75;
const CHANNEL_WEIGHTS = Object.freeze({ bm25: 0.3, ent: 0.25, dense: 0.45 });

/**
 * Strips `[KEY: ...]`, `| flags`, and `is_origin` metadata, and replaces
 * `@ENTITY_ID` tokens with readable display names for dense encoders.
 * @param {string} text
 * @param {Record<string, string>} [cast_map={}]
 * @returns {string}
 */
export function sanitize_for_embedding(text, cast_map = {}) {
  if (!text || typeof text !== "string") return "";
  let clean = text.trim();
  // Strip outer [KEY: ... | flags] wrapper if present
  const bracket_match = /^\[[^\]:]+:\s*([\s\S]*?)\]$/.exec(clean);
  if (bracket_match) clean = bracket_match[1];
  // Strip trailing | flags
  clean = clean.replace(/\|[^|\]]*$/g, "");
  // Replace @ENTITY_ID with display name or readable form
  clean = clean.replace(/@([A-Z0-9_-]{2,36})/g, (_, id) => {
    const upper = id.toUpperCase();
    return cast_map[upper] || id.toLowerCase().replace(/[_-]+/g, " ");
  });
  return clean.replace(/\s+/g, " ").trim();
}

/**
 * Symmetric Int8 quantization for 384-d vectors.
 * @param {Float32Array | number[]} vec
 * @returns {{ vec_i8: Int8Array, scale: number }}
 */
export function quantize_int8(vec) {
  if (!vec || !vec.length) return { vec_i8: new Int8Array(0), scale: 1 };
  let max_abs = 0;
  for (let i = 0; i < vec.length; i++) {
    const abs = Math.abs(vec[i]);
    if (abs > max_abs) max_abs = abs;
  }
  const scale = max_abs > 0 ? max_abs / 127 : 1;
  const vec_i8 = new Int8Array(vec.length);
  for (let i = 0; i < vec.length; i++) {
    vec_i8[i] = Math.max(-127, Math.min(127, Math.round(vec[i] / scale)));
  }
  return { vec_i8, scale };
}

/**
 * Dequantizes an Int8Array vector back to Float32Array.
 * @param {Int8Array | number[]} vec_i8
 * @param {number} scale
 * @returns {Float32Array}
 */
export function dequantize_int8(vec_i8, scale = 1) {
  if (!vec_i8 || !vec_i8.length) return new Float32Array(0);
  const out = new Float32Array(vec_i8.length);
  for (let i = 0; i < vec_i8.length; i++) {
    out[i] = vec_i8[i] * scale;
  }
  return out;
}

function tokenize_lexical(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function extract_entity_handles(text) {
  const handles = new Set();
  const re = /@([A-Z0-9_-]{2,36})/g;
  let m;
  while ((m = re.exec(String(text || ""))) !== null) {
    handles.add(m[1].toUpperCase());
  }
  return handles;
}

/**
 * Extracts individual bracketed memories (`[KEY: text]`) from a `past` string.
 * Marks `usr_`-prefixed memories with `is_origin: true` for priority retrieval.
 *
 * @param {string} pastString - Raw bracketed memory string from entity.past
 * @returns {Array<{ id: string, key: string, text: string, is_origin: boolean }>}
 */
export function extract_memory_candidates(pastString) {
  if (!pastString || typeof pastString !== "string") return [];

  const candidates = [];
  const regex = /\[([a-zA-Z0-9_]+):\s*([^\]]+)\]/g;
  let match;

  while ((match = regex.exec(pastString)) !== null) {
    const key = match[1];
    const text = match[2].trim();
    const is_origin = key.toLowerCase().startsWith("usr_");

    candidates.push({ id: key, key, text, is_origin });
  }

  return candidates;
}

/**
 * Ranks memory candidates using Signal-Gated Weighted RRF (k = 15) across:
 * - `bm25`: lexical BM25 over sanitized prose (gated: bm25 > 0)
 * - `ent`: exact `@ENTITY_ID` handle overlap with `active_entity_ids` (gated: overlap > 0)
 * - `dense`: per-query z-score standardized cosine similarity (gated: z > 0.75)
 *
 * Falls back to `0.5 * origin_multiplier` when no query signals are supplied.
 *
 * @param {Array<{ id: string, text: string, vector?: number[] | Float32Array, is_origin?: boolean }>} candidates
 * @param {number[] | Float32Array | { query_text?: string, query_vector?: number[] | Float32Array | null, active_entity_ids?: string[], cast_map?: Record<string, string> } | null} query_or_options
 * @returns {Array<{ item: any, score: number, length: number }>}
 */
export function rank_memories(candidates, query_or_options = null) {
  if (!Array.isArray(candidates) || candidates.length === 0) return [];

  const is_raw_vector = Array.isArray(query_or_options) || ArrayBuffer.isView(query_or_options);
  const opts = is_raw_vector ? { query_vector: query_or_options } : query_or_options || {};
  const query_text = typeof opts.query_text === "string" ? opts.query_text : "";
  const query_vector = opts.query_vector || null;
  const active_ids = new Set((opts.active_entity_ids || []).map((id) => String(id).toUpperCase()));
  const cast_map = opts.cast_map || {};

  const has_usable_dense = Boolean(query_vector && candidates.some((c) => Boolean(c?.vector)));
  const has_signals = Boolean(query_text.trim() || has_usable_dense || active_ids.size > 0);
  if (!has_signals) {
    return candidates
      .map((item) => {
        const origin_multiplier = item.is_origin ? EMOTIONAL_WEIGHT.ORIGIN_SCORE_MULTIPLIER : 1.0;
        return { item, score: 0.5 * origin_multiplier, length: (item.text || "").length };
      })
      .sort((a, b) => b.score - a.score);
  }

  // 1. Precompute BM25 document frequencies
  const query_tokens = tokenize_lexical(sanitize_for_embedding(query_text, cast_map));
  const doc_tokens_list = candidates.map((item) => tokenize_lexical(sanitize_for_embedding(item.text, cast_map)));
  const avg_dl = doc_tokens_list.reduce((s, t) => s + t.length, 0) / Math.max(1, candidates.length);
  const df = new Map();
  for (const tokens of doc_tokens_list) {
    for (const tok of new Set(tokens)) {
      df.set(tok, (df.get(tok) || 0) + 1);
    }
  }

  const bm25_scores = doc_tokens_list.map((tokens) => {
    if (query_tokens.length === 0 || tokens.length === 0) return 0;
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    let score = 0;
    for (const qt of query_tokens) {
      const f = tf.get(qt) || 0;
      if (f === 0) continue;
      const n_q = df.get(qt) || 0;
      const idf = Math.log(1 + (candidates.length - n_q + 0.5) / (n_q + 0.5));
      score += (idf * f * (BM25_K1 + 1)) / (f + BM25_K1 * (1 - BM25_B + (BM25_B * tokens.length) / Math.max(1, avg_dl)));
    }
    return score;
  });

  // 2. Entity handle overlap
  const ent_scores = candidates.map((item) => {
    if (active_ids.size === 0) return 0;
    const handles = extract_entity_handles(item.text);
    let hits = 0;
    for (const h of handles) {
      if (active_ids.has(h)) hits++;
    }
    return hits;
  });

  // 3. Dense cosine + per-query z-score standardization
  const raw_cosines = candidates.map((item) => (item.vector && query_vector ? cosine_similarity(item.vector, query_vector) : null));
  const valid_cosines = raw_cosines.filter((c) => c !== null);
  let cos_mean = 0;
  let cos_std = 0;
  if (valid_cosines.length > 0) {
    cos_mean = valid_cosines.reduce((a, b) => a + b, 0) / valid_cosines.length;
    const variance = valid_cosines.reduce((a, b) => a + (b - cos_mean) ** 2, 0) / valid_cosines.length;
    cos_std = Math.sqrt(variance);
  }

  const dense_eligible = raw_cosines.map((c) => {
    if (c === null) return false;
    if (cos_std > 1e-6) return (c - cos_mean) / cos_std > 0.75;
    return c > 0.5;
  });

  // Helper: compute 1-indexed ranks strictly among eligible indices
  const build_ranks = (scores, eligible_mask) => {
    const indices = [];
    for (let i = 0; i < scores.length; i++) {
      if (eligible_mask[i]) indices.push(i);
    }
    indices.sort((a, b) => scores[b] - scores[a]);
    const ranks = new Array(scores.length).fill(0);
    indices.forEach((idx, pos) => {
      ranks[idx] = pos + 1;
    });
    return ranks;
  };

  const bm25_ranks = build_ranks(
    bm25_scores,
    bm25_scores.map((s) => s > 0),
  );
  const ent_ranks = build_ranks(
    ent_scores,
    ent_scores.map((s) => s > 0),
  );
  const dense_ranks = build_ranks(
    raw_cosines.map((c) => c ?? -Infinity),
    dense_eligible,
  );

  // 4. Signal-Gated Weighted RRF (k = 15)
  const scored = candidates.map((item, i) => {
    const has_dense = raw_cosines[i] !== null;
    const active_weight_sum = CHANNEL_WEIGHTS.bm25 + CHANNEL_WEIGHTS.ent + (has_dense ? CHANNEL_WEIGHTS.dense : 0);
    let rrf = 0;
    if (bm25_ranks[i] > 0) rrf += CHANNEL_WEIGHTS.bm25 / active_weight_sum / (RRF_K + bm25_ranks[i]);
    if (ent_ranks[i] > 0) rrf += CHANNEL_WEIGHTS.ent / active_weight_sum / (RRF_K + ent_ranks[i]);
    if (dense_ranks[i] > 0) rrf += CHANNEL_WEIGHTS.dense / active_weight_sum / (RRF_K + dense_ranks[i]);

    // Origin boost applies ONLY when at least one signal gate fired (zero-match origins stay 0.0)
    const origin_multiplier = item.is_origin ? EMOTIONAL_WEIGHT.ORIGIN_SCORE_MULTIPLIER : 1.0;
    return { item, score: rrf * origin_multiplier, length: (item.text || "").length };
  });

  return scored.sort((a, b) => b.score - a.score);
}

/**
 * Two-Tier context-memory allocation (supports native token budgeting or character budgeting):
 * - Tier 1: Guaranteed per-entity floor for primary participants.
 * - Tier 2: Universal gravity-weighted overflow pool for secondary cast and world lore.
 *
 * @param {object} params
 * @param {Array<any>} params.primary_memories
 * @param {Array<any>} params.lore_memories
 * @param {number[] | Float32Array | null} [params.query_vector=null]
 * @param {string} [params.query_text=""]
 * @param {string[]} [params.active_entity_ids=[]]
 * @param {Record<string, string>} [params.cast_map={}]
 * @param {number} [params.total_budget_characters=TOTAL_FIELD_FLOORS_CHARACTERS]
 * @param {number} [params.guaranteed_floor_characters=ENTITY_TAXONOMY.past.floor]
 * @param {number | null} [params.total_budget_tokens=null]
 * @returns {{ selected: any[], total_characters: number, total_tokens: number, tier1_count: number, tier2_count: number }}
 */
export function select_context_memories({
  primary_memories = [],
  lore_memories = [],
  query_vector = null,
  query_text = "",
  active_entity_ids = [],
  cast_map = {},
  total_budget_characters = TOTAL_FIELD_FLOORS_CHARACTERS,
  guaranteed_floor_characters = ENTITY_TAXONOMY.past.floor,
  total_budget_tokens = null,
}) {
  const rank_opts = { query_text, query_vector, active_entity_ids, cast_map };
  const ranked_primary = rank_memories(primary_memories, rank_opts);
  const ranked_lore = rank_memories(lore_memories, rank_opts);

  const use_tokens = total_budget_tokens !== null && total_budget_tokens !== undefined;
  const max_budget = use_tokens ? Math.max(0, total_budget_tokens) : Math.max(0, total_budget_characters);
  const floor_budget =
    use_tokens ?
      Math.min(Math.ceil(ENTITY_TAXONOMY.past.floor / CONTEXT_BUDGET.CHARS_PER_TOKEN), max_budget)
    : Math.min(guaranteed_floor_characters, max_budget);

  const item_cost = (entry) => (use_tokens ? count_tokens(entry.item?.text || "") : entry.length);

  const selected = [];
  let current_usage = 0;
  let current_characters = 0;
  let current_tokens = 0;
  let tier1_count = 0;

  // --- TIER 1: Guaranteed Floor Allocation for Primary Participants ---
  const remaining_primary = [];
  for (const entry of ranked_primary) {
    const cost = item_cost(entry);
    if (current_usage + cost <= floor_budget) {
      selected.push(entry.item);
      current_usage += cost;
      current_characters += entry.length;
      current_tokens += count_tokens(entry.item?.text || "");
      tier1_count++;
    } else {
      remaining_primary.push(entry);
    }
  }

  // --- TIER 2: Universal Gravity-Weighted Overflow Pool ---
  const overflow_pool = [...remaining_primary, ...ranked_lore].sort((a, b) => b.score - a.score);

  let tier2_count = 0;
  for (const entry of overflow_pool) {
    const cost = item_cost(entry);
    if (current_usage + cost <= max_budget) {
      selected.push(entry.item);
      current_usage += cost;
      current_characters += entry.length;
      current_tokens += count_tokens(entry.item?.text || "");
      tier2_count++;
    }
  }

  return { selected, total_characters: current_characters, total_tokens: current_tokens, tier1_count, tier2_count };
}
