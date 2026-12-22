/**
 * @file src/engine/vectors.js
 * Embedding retrieval context and turn physics for the chrono engine:
 * vector cache backfill, masked-text embedding cache, speaker-turn
 * physics, and retrieval hydration (memory vectors + weighted query).
 */

import { coerce_numeric_key, load_story_vectors, prune_legacy_vectors, upsert_story_vectors } from "@data";
import { embedder } from "@media";
import {
  build_cast_map,
  dequantize_int8,
  evaluate_round_physics,
  extract_memory_candidates,
  select_speaker_turns,
  quantize_int8,
  sanitize_for_embedding,
  scope_memory_id,
} from "@simulation";
import { execution } from "@state";
import { fnv1a_hash, mask_entity_names } from "@utils";

export async function load_dequantized_vectors(story_id) {
  const map = new Map();
  if (!story_id) return map;
  const cached = await load_story_vectors(story_id, embedder.get_model_key());
  for (const row of cached) {
    if (row?.memory_id && row?.vec_i8?.length > 0) {
      map.set(row.memory_id, dequantize_int8(row.vec_i8, row.scale));
    }
  }
  return map;
}

export function create_first_chunk_stager(ai_quadrant) {
  let staged = false;
  return () => {
    if (staged) return;
    staged = true;
    execution.generating_entity = {
      type: "ai",
      name: ai_quadrant.name || "AI",
      avatar: ai_quadrant.profile_picture || null,
      color: ai_quadrant.signature_color || null,
    };
  };
}

export function combine_weighted_vectors(user_vec, ai_vec, user_weight = 0.65, ai_weight = 0.35) {
  if (!user_vec || !ai_vec || user_vec.length !== ai_vec.length) return user_vec || ai_vec || null;
  const out = new Float32Array(user_vec.length);
  let sum_sq = 0;
  for (let i = 0; i < user_vec.length; i++) {
    const v = user_weight * user_vec[i] + ai_weight * ai_vec[i];
    out[i] = v;
    sum_sq += v * v;
  }
  const norm = Math.sqrt(sum_sq);
  if (norm === 0) return null;
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

export function schedule_vector_backfill(story_id, entities) {
  if (!story_id || typeof window === "undefined") return;
  const model_key = embedder.get_model_key();
  const cast_map = build_cast_map([entities.AI, entities.USER, entities.FRACTAL]);
  // Owner-tagged candidates: memory keys are scoped per entity slot
  // (`AI:EVENT` vs `USER:EVENT`) so same-named memories never collide.
  const tag_owner = (list, owner) => list.map((c) => ({ ...c, owner }));
  const all_candidates = [
    ...tag_owner(extract_memory_candidates(entities.AI?.past || ""), "AI"),
    ...tag_owner(extract_memory_candidates(entities.USER?.past || ""), "USER"),
    ...tag_owner(extract_memory_candidates(entities.FRACTAL?.past || ""), "FRACTAL"),
  ];
  if (all_candidates.length === 0) return;

  Promise.resolve()
    .then(async () => {
      const cached = await load_story_vectors(story_id, model_key);
      // One-time migration: drop bare-key rows superseded by scoped ids.
      await prune_legacy_vectors(story_id, model_key);
      const hash_by_id = new Map(cached.filter((r) => r.vec_i8?.length > 0).map((r) => [r.memory_id, r.text_hash]));
      const stale = [];
      for (const c of all_candidates) {
        const clean = sanitize_for_embedding(c.text, cast_map);
        if (!clean) continue;
        const text_hash = fnv1a_hash(clean);
        const scoped_id = scope_memory_id(c.owner, c.key);
        if (hash_by_id.get(scoped_id) !== text_hash) {
          stale.push({ key: scoped_id, clean, text_hash });
        }
      }
      if (stale.length === 0) return;
      for (let i = 0; i < stale.length; i += 8) {
        const chunk = stale.slice(i, i + 8);
        const vecs = await embedder.embed(chunk.map((x) => x.clean));
        if (!vecs) return;
        const now = Date.now();
        await upsert_story_vectors(
          chunk.map((item, index) => {
            const { vec_i8, scale } = quantize_int8(vecs[index]);
            return { memory_id: item.key, story_id: coerce_numeric_key(story_id), model_key, text_hash: item.text_hash, scale, vec_i8, updated_at: now };
          }),
        );
      }
    })
    .catch(() => {});
}

const _turn_vector_cache = new Map();
const MAX_TURN_VECTOR_CACHE = 64;

export function get_cached_masked_vector(text, entities) {
  if (!text || typeof text !== "string") return null;
  const masked = mask_entity_names(text, entities).trim();
  if (!masked) return null;
  // Key by the masked text itself: a 32-bit hash key can collide two
  // different turns onto one wrong vector.
  return _turn_vector_cache.get(masked) || null;
}

export async function embed_masked_texts_cached(texts, entities) {
  if (!embedder.ready || !Array.isArray(texts) || texts.length === 0) return;
  const uncached_by_key = new Map();
  for (const text of texts) {
    if (!text || typeof text !== "string") continue;
    const masked = mask_entity_names(text, entities).trim();
    if (!masked) continue;
    const key = masked;
    if (!_turn_vector_cache.has(key) && !uncached_by_key.has(key)) {
      uncached_by_key.set(key, masked);
    }
  }
  if (uncached_by_key.size === 0) return;

  const entries = [...uncached_by_key.entries()];
  for (let i = 0; i < entries.length; i += 16) {
    const chunk = entries.slice(i, i + 16);
    const vecs = await embedder.embed(chunk.map(([, masked]) => masked));
    if (!vecs) return;
    for (let j = 0; j < chunk.length; j++) {
      const vec = vecs[j];
      if (!vec) continue;
      if (_turn_vector_cache.size >= MAX_TURN_VECTOR_CACHE) {
        const oldest_key = _turn_vector_cache.keys().next().value;
        if (oldest_key !== undefined) _turn_vector_cache.delete(oldest_key);
      }
      _turn_vector_cache.set(chunk[j][0], vec);
    }
  }
}

export async function compute_turn_physics(history, entities, speaker = "ai") {
  if (!embedder.ready) return null;

  const turns = select_speaker_turns(history, speaker, 8);
  if (turns.length === 0) return null;

  const future_texts = [entities.FRACTAL?.future, entities.AI?.future].map((text) => String(text || "").trim()).filter(Boolean);

  const texts_to_warm = [...turns.map((turn) => turn.text), ...future_texts];
  await embed_masked_texts_cached(texts_to_warm, entities);

  const vectors = [];
  for (const turn of turns) {
    const vector = get_cached_masked_vector(turn.text, entities);
    if (!vector) return null;
    vectors.push(vector);
  }

  const future_vectors = future_texts.map((text) => get_cached_masked_vector(text, entities)).filter(Boolean);

  return evaluate_round_physics({ vectors, future_vectors });
}

export async function hydrate_retrieval_context(story_id, entities, history) {
  let memory_vectors = new Map();
  let query_vector = null;
  if (story_id) {
    try {
      memory_vectors = await load_dequantized_vectors(story_id);
    } catch {
      // Ignore vector cache read errors; Tier 0 remains active.
    }
  }
  const cast_map = build_cast_map([entities.AI, entities.USER, entities.FRACTAL]);
  const rows = Array.isArray(history) ? history : [];
  let user_idx = -1;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i]?.role === "user" && typeof rows[i].text === "string" && rows[i].text.trim()) {
      user_idx = i;
      break;
    }
  }
  let ai_idx = -1;
  if (user_idx > 0) {
    for (let i = user_idx - 1; i >= 0; i--) {
      if (rows[i]?.role === "ai" && typeof rows[i].text === "string" && rows[i].text.trim()) {
        ai_idx = i;
        break;
      }
    }
  }

  if (user_idx !== -1 && ai_idx !== -1) {
    const user_clean = sanitize_for_embedding(rows[user_idx].text, cast_map);
    const ai_clean = sanitize_for_embedding(rows[ai_idx].text, cast_map);
    const [user_vec, ai_vec] = await Promise.all([
      user_clean ? embedder.embed_query(user_clean, 400) : Promise.resolve(null),
      ai_clean ? embedder.embed_query(ai_clean, 400) : Promise.resolve(null),
    ]);
    query_vector = user_vec && ai_vec ? combine_weighted_vectors(user_vec, ai_vec, 0.65, 0.35) : user_vec || ai_vec || null;
  } else {
    const raw_query = rows
      .slice(-3)
      .map((h) => h?.text || "")
      .filter(Boolean)
      .join(" ");
    const clean_query = sanitize_for_embedding(raw_query, cast_map);
    if (clean_query) {
      query_vector = await embedder.embed_query(clean_query, 400);
    }
  }
  schedule_vector_backfill(story_id, entities);
  return { memory_vectors, query_vector };
}
