/**
 * src/data/db.js
 * ============================================================================
 * 🗄️ PERSISTENCE ENGINE (Dexie.js)
 * ============================================================================
 *
 * Pure Promise-based IndexedDB cabinet (`"rpglitch"`, schema v4):
 * - Database instance, lifecycle, and cross-tab `versionchange` quiesce
 * - Story & simulation-log key coercion helpers
 * - Active session pointer (`kv_settings`) & recent session access tracking
 *
 * Schema v4 (UUID backend ids + editable handles):
 * - `entities` gains a `handle` index (backend `id` is an immutable UUID,
 *   the visible `@handle` slug is user-editable)
 * - `stories` drops the `*npc_ids` index (world-cast roster retired)
 * - `sessions` table removed (active story pointer lives in `kv_settings`)
 * - v3->v4 upgrade remaps legacy string entity ids to UUIDs, backfills
 *   handles from the old ids, re-points story/log entity refs, drops
 *   `npc_ids` from stories, and clears stale `memory_vectors`
 * Canonical NUMERIC `story_id` at rest (matches `stories.++id`): older
 * builds stored the id as a string, healed by flag-gated
 * `heal_canonical_story_ids()` — deliberately NOT a Dexie version bump,
 * since pre-squash installs may sit above any declared version.
 * ============================================================================
 */

import Dexie from "dexie";

/** Durably stored active session key in `kv_settings`. */
export const SESSION_ID_KEY = "active_session_id";

/**
 * Dexie database instance.
 */
export const db = /** @type {any} */ (new Dexie("rpglitch"));

// Canonical Schema (Version 4; mutation_ledger + sessions removed, entities carry handle)
db.version(1).stores({
  entities: "id, name, summary, profile_picture, signature_color, created_at, updated_at, tags, type",
  stories: "++id, title, ai_id, user_id, fractal_id, round, created_at, updated_at, *npc_ids",
  simulation_log: "++id, story_id, role, type, character_name, text, seed, meta, created_at",
  kv_settings: "key",
  sessions: "++id, session_id, timestamp",
  audio_prefs: "key",
});

db.version(2).stores({ mutation_ledger: null });
db.version(3).stores({ memory_vectors: "[memory_id+model_key], [story_id+model_key], story_id, model_key, text_hash" });

// Schema v4: UUID backend ids + editable handles. `entities` gains a `handle`
// index, `stories` drops `*npc_ids`, the `sessions` table is removed.
// The upgrade below is SELF-CONTAINED (no @utils imports — db.js sits at the
// bottom of the import graph and an import cycle would break the cabinet).
db.version(4)
  .stores({
    entities: "id, handle, name, summary, profile_picture, signature_color, created_at, updated_at, tags, type",
    stories: "++id, title, ai_id, user_id, fractal_id, round, created_at, updated_at",
    sessions: null,
  })
  .upgrade(async (tx) => {
    const UUID_PATTERN = /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/;
    const HANDLE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{0,34}[A-Z0-9]$/;
    const clean_handle = (raw) => {
      const cleaned = String(raw ?? "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toUpperCase()
        .replace(/\s*([_-])\s*/g, "$1")
        .replace(/\s+/g, "_")
        .replace(/[^A-Z0-9_-]/g, "")
        .replace(/^[_-]+/, "")
        .replace(/[_-]+$/, "")
        .slice(0, 36);
      return HANDLE_PATTERN.test(cleaned) ? cleaned : "";
    };
    const mint_uuid = () => {
      if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID().toUpperCase();
      const bytes = new Uint8Array(16);
      if (globalThis.crypto?.getRandomValues) {
        globalThis.crypto.getRandomValues(bytes);
      } else {
        for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
      }
      const hex = [...bytes];
      hex[6] = (hex[6] & 0x0f) | 0x40;
      hex[8] = (hex[8] & 0x3f) | 0x80;
      const s = [...hex]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
      return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
    };

    const entities_table = tx.table("entities");
    const old_records = await entities_table.toArray();
    const id_map = new Map();
    for (const record of old_records) {
      const old_id = record?.id != null ? String(record.id) : "";
      if (UUID_PATTERN.test(old_id.trim().toUpperCase())) {
        const canonical = old_id.trim().toUpperCase();
        id_map.set(old_id, canonical);
        id_map.set(canonical, canonical);
        const handle = clean_handle(record.handle ?? old_id ?? record.name) || "ENTITY";
        if (record.id !== canonical || record.handle !== handle) {
          await entities_table.delete(record.id);
          await entities_table.put({ ...record, id: canonical, handle });
        }
        continue;
      }
      const fresh = mint_uuid();
      id_map.set(old_id, fresh);
      const handle = clean_handle(old_id ?? record?.name) || clean_handle(record?.name) || "ENTITY";
      await entities_table.delete(record.id);
      await entities_table.put({ ...record, id: fresh, handle });
    }

    const remap_ref = (value) => {
      if (value == null) return value;
      const mapped = id_map.get(String(value));
      return mapped ?? value;
    };
    const stories_table = tx.table("stories");
    const all_stories = await stories_table.toArray();
    for (const story of all_stories) {
      const next = { ...story };
      for (const key of ["ai_id", "user_id", "fractal_id"]) {
        if (next[key] != null) next[key] = remap_ref(next[key]);
      }
      delete next.npc_ids;
      next.updated_at = Date.now();
      await stories_table.put(next);
    }

    try {
      const log_table = tx.table("simulation_log");
      const all_logs = await log_table.toArray();
      for (const entry of all_logs) {
        if (entry?.entity_id != null && id_map.has(String(entry.entity_id))) {
          await log_table.update(entry.id, { entity_id: id_map.get(String(entry.entity_id)) });
        }
      }
    } catch {
      /* simulation_log remap is best-effort; story refs above are the load-bearing ones */
    }

    try {
      await tx.table("memory_vectors").clear();
    } catch {
      /* memory_vectors may not exist on very old installs; embeddings rebuild lazily */
    }
  });

// One-time shape heal (flag-gated, version-independent): rewrites string
// `story_id` refs stored by older builds to their canonical numeric form so
// numeric-only queries keep seeing pre-update rows. Runs once ever per
// install; empty on fresh installs.
const CANONICAL_STORY_ID_FLAG = "story_id_canonical_v1";

/**
 * Heals legacy string story-id refs to canonical numbers, once ever.
 * @returns {Promise<number | false>} rows fixed, or false on failure
 */
export async function heal_canonical_story_ids() {
  try {
    const done = await db.kv_settings.get(CANONICAL_STORY_ID_FLAG);
    if (done?.value) return 0;
    let fixed = 0;
    for (const table_name of ["simulation_log", "memory_vectors"]) {
      try {
        await db
          .table(table_name)
          .toCollection()
          .modify((row) => {
            const value = row?.story_id;
            if (typeof value === "string" && value.trim() !== "" && !Number.isNaN(Number(value))) {
              row.story_id = Number(value);
              fixed += 1;
            }
          });
      } catch {
        /* the table may not exist on very old installs */
      }
    }
    await db.kv_settings.put({ key: CANONICAL_STORY_ID_FLAG, value: 1, updated_at: Date.now() });
    return fixed;
  } catch {
    return false;
  }
}

let _versionchange_quiesce = null;
let _is_versionchange_pending = false;

/**
 * Registers an emergency quiesce callback invoked synchronously when Dexie receives
 * a `versionchange` event from another tab attempting an upgrade.
 * @param {(() => void) | null} quiesce_callback
 */
export function set_versionchange_quiesce(quiesce_callback) {
  _versionchange_quiesce = quiesce_callback;
}

db.on("blocked", () => {
  console.warn("[Database] Database is blocked by another tab/version. Please close other instances.");
});

db.on("versionchange", () => {
  if (_is_versionchange_pending) return;
  _is_versionchange_pending = true;
  try {
    _versionchange_quiesce?.();
  } catch (error) {
    console.warn("[Database] Versionchange quiesce failed:", error);
  }
  db.close();
  if (typeof window !== "undefined") {
    window.location.reload();
  }
});

// ============================================================================
// 1. STORY KEY CANONICALIZATION
// ============================================================================
//
// Story ids are NUMBERS at rest (`stories.++id` auto-increment). Anything
// arriving as a numeric string (URLs, kv pointer, session state) is coerced
// once at the data-layer boundary via `coerce_numeric_key` — one stored
// shape, so no dual-shape `anyOf` queries exist anywhere.

/**
 * Coerces numeric string keys into numbers for Dexie table lookups; passes
 * UUIDs and other non-numeric keys through untouched. Single boundary funnel
 * for every story/log id entering `@data`.
 * @param {string | number} id
 * @returns {string | number}
 */
export function coerce_numeric_key(id) {
  if (typeof id === "string" && /^\d+$/.test(id.trim())) return Number(id.trim());
  return id;
}

// ============================================================================
// 2. SESSION TRACKING & KV SETTINGS
// ============================================================================

/**
 * Retrieves the currently active session ID pointer.
 * @returns {Promise<string | null>}
 */
export async function get_active_session_id() {
  const row = await db.kv_settings.get(SESSION_ID_KEY);
  return row?.value ?? null;
}

/**
 * Returns the currently active session ID pointer, or throws if none is active.
 * @returns {Promise<string>}
 * @throws {Error} If no active session found.
 */
export async function require_active() {
  const active_id = await get_active_session_id();
  if (!active_id) {
    throw new Error("[Session] No active session found.");
  }
  return active_id;
}

/**
 * Sets the active session ID pointer.
 * @param {string} session_id
 * @returns {Promise<void>}
 */
export async function set_active_session_id(session_id) {
  await db.kv_settings.put({ key: SESSION_ID_KEY, value: String(session_id), updated_at: Date.now() });
}

/**
 * Clears the active session ID pointer.
 * @returns {Promise<void>}
 */
export async function clear_active_session_id() {
  await db.kv_settings.delete(SESSION_ID_KEY);
}

/**
 * Resets the entire IndexedDB database, wiping all tables and clearing session pointers.
 * The retired `sessions` table is not touched; `memory_vectors` embeddings are
 * wiped alongside stories so no stale vectors survive a reset.
 * @returns {Promise<void>}
 */
export async function reset_database() {
  await Promise.all([
    db.entities.clear(),
    db.stories.clear(),
    db.simulation_log.clear(),
    db.kv_settings.clear(),
    db.audio_prefs.clear(),
    db.memory_vectors.clear(),
  ]);
}
