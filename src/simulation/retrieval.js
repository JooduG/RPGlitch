/**
 * src/simulation/retrieval.js
 * ============================================================================
 * 📜 TWO-TIER RETRIEVAL & VECTOR MEMORY ENGINE (Rank 1, pure simulation)
 * ============================================================================
 *
 * Core Responsibilities:
 * - Memory candidate extraction (`extract_memory_candidates`): harvests
 *   bracketed `past` memories with `is_origin` (`usr_`) and importance flags.
 * - Relevance ranking (`rank_memories`): scores candidates using cosine
 *   similarity over 384-d vectors, `EMOTIONAL_WEIGHT` / `is_origin` (`1.5x`)
 *   multipliers, and recency.
 * - Two-Tier Sieve RAG budgeting (`select_context_memories`): enforces
 *   guaranteed participant character floors from `ENTITY_TAXONOMY` and fills
 *   remaining budget from gravity-weighted overflow pools.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, no Svelte runes, no IndexedDB, no DOM.
 * - Imports only Rank 0 (`@config`, `@definitions`, `@utils`) and sibling
 *   `./brackets.js`.
 * ============================================================================
 */

import { EMOTIONAL_WEIGHT } from "@config";
import { ENTITY_TAXONOMY, TEMPORAL_KEYS } from "@definitions";
import { cosine_similarity } from "@utils";
import { parse_tagged_fields } from "./brackets.js";

/** Total guaranteed character floor across all 6 profile fields (sum: 1700 chars) */
const TOTAL_FIELD_FLOORS_CHARACTERS = TEMPORAL_KEYS.reduce((sum, key) => sum + ENTITY_TAXONOMY[key].floor, 0);

/**
 * Converts a canonical past multiline tagged-field string into candidate memory objects
 * ready for retrieval scoring.
 *
 * @param {string} past_text - multiline [KEY: VALUE | flags] string
 * @returns {Array<{ id: string, text: string, is_origin: boolean, weight: number, key: string }>}
 */
export function extract_memory_candidates(past_text) {
  const entries = parse_tagged_fields(past_text);
  if (!entries || entries.length === 0) return [];

  return entries.map((entry, entry_index) => ({
    id: `mem_${entry_index}_${entry.key.toLowerCase()}`,
    text: entry.value,
    is_origin: Boolean(entry.is_origin),
    weight: typeof entry.weight === "number" ? entry.weight : 5,
    key: entry.key,
  }));
}

/**
 * Scores candidate memory items against a query vector and applies the
 * `is_origin` protection multiplier.
 *
 * NOTE: Recency decay is handled dynamically during working memory query
 * construction (weighting newer messages over older turns in the active window),
 * so candidate scoring stays clean: pure semantic similarity * origin multiplier.
 *
 * @param {Array<{ id: string, text: string, vector?: number[], is_origin?: boolean }>} candidates
 * @param {number[]} queryVector
 * @returns {Array<{ item: any, score: number, length: number }>}
 */
export function rank_memories(candidates, queryVector) {
  if (!Array.isArray(candidates) || candidates.length === 0) return [];

  const scored = [];

  for (const item of candidates) {
    let similarity = 0.5; // fallback baseline if vector not computed yet
    if (item.vector && queryVector) {
      similarity = cosine_similarity(item.vector, queryVector);
    }

    // Origin protection: author canonical facts receive a multiplier boost
    const origin_multiplier = item.is_origin ? EMOTIONAL_WEIGHT.ORIGIN_SCORE_MULTIPLIER : 1.0;

    const final_score = similarity * origin_multiplier;
    const length = (item.text || "").length;

    scored.push({ item, score: final_score, length });
  }

  // Sort descending by score
  return scored.sort((a, b) => b.score - a.score);
}

/**
 * Two-Tier context-memory allocation in pure characters:
 * - Tier 1: Guaranteed per-entity character floor for primary participants.
 * - Tier 2: Universal gravity-weighted overflow pool for secondary cast and
 *   world lore, competing via retrieval scoring until the total budget fills.
 *
 * @param {object} params
 * @param {Array<any>} params.primary_memories - Memories / brackets belonging to main character
 * @param {Array<any>} params.lore_memories - World lore / fractal memories / other fields
 * @param {number[]} params.query_vector - 384-d semantic query vector
 * @param {number} [params.total_budget_characters=TOTAL_FIELD_FLOORS_CHARACTERS]
 * @param {number} [params.guaranteed_floor_characters=ENTITY_TAXONOMY.past.floor]
 * @returns {{ selected: any[], total_characters: number, tier1_count: number, tier2_count: number }}
 */
export function select_context_memories({
  primary_memories = [],
  lore_memories = [],
  query_vector = null,
  total_budget_characters = TOTAL_FIELD_FLOORS_CHARACTERS,
  guaranteed_floor_characters = ENTITY_TAXONOMY.past.floor,
}) {
  const ranked_primary = rank_memories(primary_memories, query_vector);
  const ranked_lore = rank_memories(lore_memories, query_vector);

  const selected = [];
  let current_characters = 0;
  let tier1_count = 0;

  // --- TIER 1: Guaranteed Floor Allocation for Primary Participants ---
  const remaining_primary = [];
  for (const entry of ranked_primary) {
    if (current_characters + entry.length <= guaranteed_floor_characters) {
      selected.push(entry.item);
      current_characters += entry.length;
      tier1_count++;
    } else {
      remaining_primary.push(entry);
    }
  }

  // --- TIER 2: Universal Gravity-Weighted Overflow Pool ---
  // Combine unallocated primary memories with world lore into unified competition
  const overflow_pool = [...remaining_primary, ...ranked_lore].sort((a, b) => b.score - a.score);

  let tier2_count = 0;
  for (const entry of overflow_pool) {
    if (current_characters + entry.length <= total_budget_characters) {
      selected.push(entry.item);
      current_characters += entry.length;
      tier2_count++;
    }
  }

  return { selected, total_characters: current_characters, tier1_count, tier2_count };
}
