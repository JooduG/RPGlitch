/**
 * src/data/vector-store.js
 * ============================================================================
 * 🗄️ MEMORY VECTOR CACHE (Dexie.js, Rank 2)
 * ============================================================================
 *
 * Persists Int8-quantized 384-d memory embeddings in `db.memory_vectors`
 * decoupled from core `entities` and `simulation_log` tables.
 * ============================================================================
 */

import { coerce_numeric_key, db } from "./db.js";

/**
 * Loads all cached vectors for a story and model key.
 * @param {string | number} story_id
 * @param {string} model_key
 * @returns {Promise<Array<{ memory_id: string, story_id: string, model_key: string, text_hash: number, scale: number, vec_i8: Int8Array, updated_at: number }>>}
 */
export async function load_story_vectors(story_id, model_key) {
  if (story_id == null || story_id === "" || !model_key || !db.memory_vectors) return [];
  return await db.memory_vectors.where({ story_id: coerce_numeric_key(story_id), model_key: String(model_key) }).toArray();
}

/**
 * Upserts a batch of Int8-quantized memory vector records in a single transaction.
 * @param {Array<Record<string, any>>} records
 * @returns {Promise<void>}
 */
export async function upsert_story_vectors(records) {
  if (!Array.isArray(records) || records.length === 0 || !db.memory_vectors) return;
  await db.transaction("rw", db.memory_vectors, async () => {
    await db.memory_vectors.bulkPut(records);
  });
}

/**
 * Deletes all cached vectors for a story.
 * @param {string | number} story_id
 * @returns {Promise<void>}
 */
export async function clear_story_vectors(story_id) {
  if (story_id == null || story_id === "" || !db.memory_vectors) return;
  await db.memory_vectors.where("story_id").equals(coerce_numeric_key(story_id)).delete();
}
