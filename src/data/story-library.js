/**
 * src/data/story-library.js
 * ============================================================================
 * 📚 STORY LIBRARY & SIMULATION LOGS (pure, no runes)
 * ============================================================================
 *
 * Cohesive persistence for stories (`db.stories`) and their narrative logs
 * (`db.simulation_log`), including active-entity claims, speaker resolution,
 * story creation from selection, and turn writers (`send`, `regenerate`).
 * ============================================================================
 */

import { TEMPORAL_KEYS } from "@definitions";
import { is_empty_narrative_message, is_telemetry_meta, match_speaker_snapshots } from "@simulation";
import { resolve_alternation_variants } from "@utils";
import { clear_story_vectors, coerce_numeric_key, db, require_active } from "./db.js";

/**
 * Minimal log-store surface the turn writers call (the reactive session store satisfies it).
 * @typedef {Object} LogStore
 * @property {Array<Object>} [feed]
 * @property {(entry: Object, snapshots?: Object) => void} [add]
 * @property {(key: string | number) => void} [remove]
 * @property {(id: string | number, patch: Object) => void} [update]
 */

// 1. STORY CRUD & CAST MANAGEMENT

/**
 * Lists all stories with associated fractal summary metadata.
 * @returns {Promise<Array<object>>}
 */
async function list_stories() {
  const all_stories = await db.stories.orderBy("updated_at").reverse().toArray();
  const fractal_ids = [...new Set(all_stories.filter((story) => story.fractal_id).map((story) => story.fractal_id))];

  const fractals = await db.entities.where("id").anyOf(fractal_ids).toArray();
  const fractal_map = new Map(fractals.map((fractal) => [fractal.id, fractal]));

  return all_stories.map((story) => {
    const fractal = fractal_map.get(story.fractal_id);
    const is_concluded = Boolean(story.is_concluded);

    return {
      id: story.id,
      title: story.title || "Untitled Story",
      state: is_concluded ? "concluded" : "active",
      last_played: story.updated_at || story.created_at,
      fractal_profile_picture: fractal?.profile_picture || "",
      fractal_name: fractal?.name || "The Void",
      signature_color: fractal?.signature_color || "default",
      ai_id: story.ai_id != null ? String(story.ai_id) : null,
      user_id: story.user_id != null ? String(story.user_id) : null,
      fractal_id: story.fractal_id != null ? String(story.fractal_id) : null,
    };
  });
}

/**
 * Retrieves a single story by ID.
 * @param {string | number} id
 * @returns {Promise<object | undefined>}
 */
async function get_story(id) {
  return await db.stories.get(coerce_numeric_key(id));
}

/**
 * Updates an existing story record.
 * @param {string | number} id
 * @param {object} changes
 * @returns {Promise<number>}
 */
async function update_story(id, changes) {
  const updated_at = changes.updated_at || Date.now();
  return await db.stories.update(coerce_numeric_key(id), { ...changes, updated_at });
}

/**
 * Resolves the entity ids currently claimed by active (non-concluded) stories.
 *
 * @returns {Promise<string[]>}
 */
async function active_entity_ids() {
  try {
    const all_stories = await db.stories.toArray();
    const normalized_ids = [...new Set(all_stories.map((story_record) => story_record.id).filter((id) => id != null))];

    const epilogue_story_id_set = new Set();
    if (normalized_ids.length > 0) {
      const simulation_log_entries = await db.simulation_log.where("story_id").anyOf(normalized_ids).toArray();
      for (const entry of simulation_log_entries) {
        if (entry?.meta?.is_epilogue) epilogue_story_id_set.add(String(entry.story_id));
      }
    }

    const claimed_entity_ids = new Set();
    for (const story of all_stories) {
      if (story.is_concluded || epilogue_story_id_set.has(String(story.id))) continue;
      for (const key of ["ai_id", "user_id", "fractal_id"]) {
        if (story[key] != null) claimed_entity_ids.add(String(story[key]));
      }
    }

    return [...claimed_entity_ids];
  } catch (error) {
    console.error("[Storage] Failed to resolve active entity claims:", error);
    return [];
  }
}

/**
 * Marks a story as concluded.
 * @param {string | number} id
 * @returns {Promise<number>}
 */
async function conclude_story(id) {
  return await db.stories.update(coerce_numeric_key(id), { is_concluded: 1, updated_at: Date.now() });
}

/**
 * Deletes a story and cascades to its simulation logs and cached memory vectors.
 * @param {string | number} id
 * @returns {Promise<void>}
 */
async function delete_story(id) {
  const story_id = coerce_numeric_key(id);
  await db.simulation_log.where("story_id").equals(story_id).delete();
  await clear_story_vectors(story_id);
  await db.stories.delete(story_id);
}

export const stories = { list: list_stories, get: get_story, update: update_story, active_entity_ids, conclude: conclude_story, delete: delete_story };

// 2. SPEAKER & ROUND RESOLUTION

/**
 * Reads a trio/cast snapshot tolerant to lowercase AND uppercase keys.
 * Story rows persist lowercase (`ai`/`user`/`fractal`); live snapshots use
 * uppercase (`AI`/`USER`/`FRACTAL`).
 * @param {any} snapshots
 * @param {"AI" | "USER" | "FRACTAL"} role_key
 * @returns {any}
 */
function read_trio_snapshot(snapshots, role_key) {
  if (!snapshots || typeof snapshots !== "object") return null;
  return snapshots[role_key] ?? snapshots[role_key.toLowerCase()] ?? null;
}

/**
 * Resolves a log speaker to its canonical entity id at creation:
 * explicit ids win; otherwise `character_name` matches the trio,
 * falling back to role-keyed trio ids.
 * @param {string} role
 * @param {string} character_name
 * @param {{ AI?: any, USER?: any, FRACTAL?: any, ai?: any, user?: any, fractal?: any } | null} [snapshots=null]
 * @param {string|number|null} [story_id=null]
 * @returns {Promise<string|null>}
 */
export async function resolve_log_entity_id(role, character_name, snapshots = null, story_id = null) {
  const key = String(character_name || "")
    .toLowerCase()
    .trim();
  const direct = match_speaker_snapshots(snapshots, key);
  if (direct) return direct;

  let trio = null;
  if (story_id != null) {
    try {
      const story = await db.stories.get(coerce_numeric_key(story_id));
      trio = story?.entity_snapshots ?? null;
    } catch {
      /* DB fallback is best-effort; fall through to null */
    }
  }

  if (key && !snapshots && trio) {
    const snap_match = match_speaker_snapshots(trio, key);
    if (snap_match) return snap_match;
  }

  const effective_trio = snapshots ?? trio;

  const role_key =
    role === "user" ? "USER"
    : role === "fractal" ? "FRACTAL"
    : role === "ai" ? "AI"
    : null;
  const trio_entry = role_key ? read_trio_snapshot(effective_trio, role_key) : null;
  return trio_entry?.id ? String(trio_entry.id) : null;
}

/**
 * Resolves the round for a log write from the story row.
 * @param {string|number|null} story_id
 * @returns {Promise<number>}
 */
async function resolve_story_round(story_id) {
  if (story_id == null) return 0;
  try {
    const story = await db.stories.get(coerce_numeric_key(story_id));
    return typeof story?.round === "number" ? story.round : 0;
  } catch {
    return 0;
  }
}

// 3. SIMULATION LOG CRUD

/**
 * Resolves a simulation log entry by exact ID or metadata reference,
 * optionally consulting a reactive feed for metadata matches.
 * @param {string | number} id
 * @param {Array<any> | null} [feed=null]
 * @returns {Promise<any | null>}
 */
async function find_log_entry(id, feed = null) {
  // Single primary-key lookup: numeric-like ids coerce to the stored number,
  // UUIDs pass through untouched.
  let entry = await db.simulation_log.get(coerce_numeric_key(id));
  if (!entry && Array.isArray(feed)) {
    const feed_match = feed.find((message) => message.id === id || message.meta?.id === id || String(message.id) === String(id));
    if (feed_match) {
      entry = await db.simulation_log.get(feed_match.id);
    }
  }
  if (!entry) {
    entry = await db.simulation_log.filter((message) => message.meta?.id === id).first();
  }
  return entry || null;
}

/**
 * Single orchestrated log writer: appends a narrative message to the
 * simulation log, stamps the speaker entity id, resolves the round from the
 * story row, and notifies the bound reactive feed.
 * Sessionless writes degrade to a no-op sentinel instead of throwing.
 * @param {string} text
 * @param {string} role
 * @param {string} character_name
 * @param {Object} [options]
 * @param {string} [options.turn_type="USER_TURN"]
 * @param {Record<string, any>} [options.meta={}]
 * @param {any[]} [options.attachments=[]]
 * @param {string|number|null} [options.story_id=null]
 * @param {number|null} [options.round=null]
 * @param {string|null} [options.entity_id=null]
 * @param {{ AI?: any, USER?: any, FRACTAL?: any } | null} [options.snapshots=null]
 * @param {{ log_store?: LogStore } | null} [env=null]
 * @returns {Promise<Record<string, any>>}
 */
export async function log_message(
  text,
  role,
  character_name,
  { turn_type = "USER_TURN", meta = {}, attachments = [], story_id = null, entity_id = null, round = null, snapshots = null } = {},
  env = null,
) {
  const skip_entry = (resolved_story_id) => ({
    id: meta?.id || `skip-${Date.now()}`,
    story_id: resolved_story_id,
    role,
    text: "",
    character_name,
    turn_type,
    meta,
  });
  let effective_story_id = story_id ?? null;
  if (effective_story_id == null) {
    try {
      effective_story_id = await require_active();
    } catch {
      return skip_entry(null);
    }
  }
  // Canonicalize once at the boundary: numeric story id at rest from here on.
  effective_story_id = coerce_numeric_key(effective_story_id);

  if (is_empty_narrative_message(text, { attachments, meta })) {
    return skip_entry(effective_story_id);
  }

  /** @type {any} */
  const entry = {
    story_id: effective_story_id,
    role,
    type: "text",
    text,
    character_name,
    entity_id: entity_id ?? (await resolve_log_entity_id(role, character_name, snapshots, effective_story_id)),
    turn_type,
    round: round != null ? round : await resolve_story_round(effective_story_id),
    meta: structuredClone(meta),
    created_at: Date.now(),
  };
  if (attachments && attachments.length > 0) {
    entry.attachments = structuredClone(attachments);
  }
  if (meta && meta.id) {
    entry.id = meta.id;
    await db.simulation_log.put(entry);
  } else {
    entry.id = await db.simulation_log.add(entry);
  }
  env?.log_store?.add?.(entry, snapshots);
  return entry;
}

/**
 * Fetches the full simulation log history for a given story ordered by creation time.
 * @param {string|number} story_id
 * @returns {Promise<any[]>}
 */
export async function load_log(story_id) {
  if (!story_id) return [];
  return await db.simulation_log.where("story_id").equals(coerce_numeric_key(story_id)).sortBy("created_at");
}

/**
 * Deletes a single simulation log entry by ID or metadata reference.
 * @param {string | number} id
 * @param {{ log_store?: LogStore } | null} [env=null]
 * @returns {Promise<void>}
 */
export async function delete_log_entry(id, env = null) {
  const entry = await find_log_entry(id, env?.log_store?.feed);
  if (Array.isArray(entry?.meta?.caretaken) && entry.meta.caretaken.length > 0) {
    console.warn(`[StoryLibrary] Refusing to delete locked (caretaken) log entry ${id}.`);
    return;
  }
  const key = entry?.id != null ? entry.id : coerce_numeric_key(id);
  await db.simulation_log.delete(key);
  env?.log_store?.remove?.(key);
}

/**
 * Updates text for an existing simulation log entry, with optional meta merge.
 * Refuses to mutate rows that have already been caretaken.
 * @param {string | number} id
 * @param {string} new_text
 * @param {Record<string, any> | null} [meta_patch=null]
 * @param {{ log_store?: LogStore } | null} [env=null]
 * @returns {Promise<void>}
 */
export async function edit_log_entry(id, new_text, meta_patch = null, env = null) {
  const entry = await find_log_entry(id, env?.log_store?.feed);
  if (Array.isArray(entry?.meta?.caretaken) && entry.meta.caretaken.length > 0) {
    console.warn(`[StoryLibrary] Refusing to edit locked (caretaken) log entry ${id}.`);
    return;
  }
  const key = entry ? entry.id : coerce_numeric_key(id);
  const changes = { text: new_text };
  if (meta_patch && typeof meta_patch === "object") {
    changes.meta = { ...entry?.meta, ...meta_patch };
  }
  await db.simulation_log.update(key, changes);
  env?.log_store?.update?.(id, meta_patch && typeof meta_patch === "object" ? { text: new_text, meta: changes.meta } : { text: new_text });
}

/**
 * Patches metadata onto an existing simulation log entry (deep-merging `telemetry`
 * when both exist) without blocking on caretaken locks.
 * @param {string | number} id
 * @param {Record<string, any>} meta_patch
 * @param {{ log_store?: LogStore } | null} [env=null]
 * @returns {Promise<void>}
 */
export async function patch_log_meta(id, meta_patch, env = null) {
  if (!id || !meta_patch || typeof meta_patch !== "object") return;
  const entry = await find_log_entry(id, env?.log_store?.feed);
  const key = entry ? entry.id : coerce_numeric_key(id);
  const base_meta = entry?.meta && typeof entry.meta === "object" ? entry.meta : {};
  const next_meta = { ...base_meta, ...meta_patch };
  if (base_meta.telemetry && meta_patch.telemetry && typeof meta_patch.telemetry === "object") {
    next_meta.telemetry = { ...base_meta.telemetry, ...meta_patch.telemetry };
  }
  await db.simulation_log.update(key, { meta: next_meta });
  env?.log_store?.update?.(id, { meta: next_meta });
}

/**
 * Stamps `entity_key` onto `meta.caretaken` (deduplicated) for each log entry in `ids`
 * within a single `rw` transaction, then mirrors the updated `meta` into `env.log_store`.
 * @param {Array<string | number>} ids
 * @param {string} entity_key
 * @param {{ log_store?: LogStore } | null} [env=null]
 * @returns {Promise<void>}
 */
export async function mark_caretaken(ids, entity_key, env = null) {
  if (!Array.isArray(ids) || ids.length === 0 || !entity_key) return;
  const key_name = String(entity_key).toUpperCase();
  const updates = [];

  await db.transaction("rw", db.simulation_log, async () => {
    for (const raw_id of ids) {
      if (raw_id == null) continue;
      const key = coerce_numeric_key(raw_id);
      const row = await db.simulation_log.get(key);
      if (!row) continue;
      const existing = Array.isArray(row.meta?.caretaken) ? row.meta.caretaken : [];
      if (existing.includes(key_name)) continue;
      const next_meta = { ...row.meta, caretaken: [...existing, key_name] };
      await db.simulation_log.update(key, { meta: next_meta });
      updates.push({ id: raw_id, meta: next_meta });
    }
  });

  for (const { id, meta } of updates) {
    env?.log_store?.update?.(id, { meta });
  }
}

/**
 * Validates an attachment index against an entry's attachments array.
 * Negative indices must never reach splice()/assignment: splice(-1) silently
 * removes the LAST attachment and arr[-1] writes a "-1" property that
 * structuredClone then drops. Append-at-end (idx === length) stays legal.
 * @param {any} entry
 * @param {number} attachment_index
 * @returns {boolean}
 */
function is_valid_attachment_index(entry, attachment_index) {
  return Array.isArray(entry?.attachments) && Number.isInteger(attachment_index) && attachment_index >= 0 && attachment_index <= entry.attachments.length;
}

/**
 * Updates an attachment at a specific index in a log entry.
 * @param {string | number} id
 * @param {number} attachment_index
 * @param {Record<string, any>} new_attachment
 * @param {{ log_store?: LogStore } | null} [env=null]
 * @returns {Promise<void>}
 */
export async function update_log_attachment(id, attachment_index, new_attachment, env = null) {
  const entry = await find_log_entry(id, env?.log_store?.feed);
  if (!entry) return;
  if (!Array.isArray(entry.attachments)) {
    entry.attachments = [];
  }
  if (!is_valid_attachment_index(entry, attachment_index)) return;
  entry.attachments[attachment_index] = structuredClone(new_attachment);
  const plain_entry = structuredClone(entry);
  await db.simulation_log.put(plain_entry);
  env?.log_store?.update?.(id, { attachments: plain_entry.attachments });
}

/**
 * Removes an attachment from a log entry (or deletes the entry if it becomes
 * an empty non-telemetry bubble).
 * @param {string | number} id
 * @param {number} attachment_index
 * @param {{ log_store?: LogStore } | null} [env=null]
 * @returns {Promise<void>}
 */
export async function delete_log_attachment(id, attachment_index, env = null) {
  const entry = await find_log_entry(id, env?.log_store?.feed);
  if (!entry || !Array.isArray(entry.attachments) || !is_valid_attachment_index(entry, attachment_index) || attachment_index >= entry.attachments.length)
    return;

  entry.attachments.splice(attachment_index, 1);
  if (is_empty_narrative_message(entry.text, { attachments: entry.attachments, meta: entry.meta })) {
    const key = entry.id != null ? entry.id : coerce_numeric_key(id);
    await db.simulation_log.delete(key);
    env?.log_store?.remove?.(key);
    return;
  }

  const plain_entry = structuredClone(entry);
  await db.simulation_log.put(plain_entry);
  env?.log_store?.update?.(id, { attachments: plain_entry.attachments });
}

// 4. STORY SESSION CREATION & TURN WRITERS

/**
 * Creates a new story record from a character/fractal storyboard selection,
 * writing the STORY_START system entry. The cast is exactly the chosen trio
 * (ai/user/fractal) — there is no ambient NPC roster.
 * @param {Record<string, any>} selection
 * @param {{ log_store?: LogStore, set_active?: (id: number) => Promise<void> }} [deps={}]
 * @returns {Promise<number>} story id (canonical numeric key)
 */
function clone_snapshot_with_variants(entity) {
  if (!entity) return {};
  const snapshot = structuredClone(entity);
  for (const key of TEMPORAL_KEYS) {
    if (typeof snapshot[key] === "string" && snapshot[key].includes("{")) {
      snapshot[key] = resolve_alternation_variants(snapshot[key]);
    }
  }
  return snapshot;
}

export async function create_from_selection(selection, deps = {}) {
  const [ai_entity, user_entity, fractal_entity] = await Promise.all([
    selection.ai_id ? db.entities.get(selection.ai_id) : null,
    selection.user_id ? db.entities.get(selection.user_id) : null,
    selection.fractal_id ? db.entities.get(selection.fractal_id) : null,
  ]);

  const visual_style = selection.visual_style || "default";
  const narrative_style = selection.narrative_style || "default";
  console.debug("[StoryLibrary] Creating story with narrative_style:", narrative_style);

  const now = Date.now();
  const id = await db.stories.add({
    title: selection.story_title || "New Story",
    ai_id: selection.ai_id,
    user_id: selection.user_id,
    fractal_id: selection.fractal_id,
    visual_style,
    narrative_style,
    entity_snapshots: {
      ai: clone_snapshot_with_variants(ai_entity),
      user: clone_snapshot_with_variants(user_entity),
      fractal: clone_snapshot_with_variants(fractal_entity),
    },
    created_at: now,
    updated_at: now,
    round: 0,
  });

  const story_id = coerce_numeric_key(id);
  if (typeof deps.set_active === "function") {
    await deps.set_active(story_id);
  }

  const entry = {
    story_id,
    role: "system",
    type: "text",
    text: `Story Started: ${selection.story_title}`,
    turn_type: "SYSTEM_TURN",
    round: 0,
    meta: { type: "STORY_START" },
    created_at: Date.now(),
  };
  entry.id = await db.simulation_log.add(entry);
  deps.log_store?.add?.(entry);

  return story_id;
}

/**
 * Logs a user turn message in the simulation log.
 * @param {string} text
 * @param {{ active_id?: string | null, log_store?: LogStore }} [deps={}]
 * @returns {Promise<any>}
 */
export async function send(text, deps = {}) {
  let speaker_name = "User";
  let round = 0;
  let story_id = deps?.active_id ?? null;
  try {
    if (story_id == null) story_id = await require_active();
    const story = await db.stories.get(coerce_numeric_key(story_id));
    speaker_name = read_trio_snapshot(story?.entity_snapshots, "USER")?.name || "User";
    round = typeof story?.round === "number" ? story.round : 0;
  } catch {
    story_id = null;
  }
  return await log_message(text, "user", speaker_name, { turn_type: "USER_TURN", round, story_id }, { log_store: deps?.log_store });
}

/**
 * Removes trailing turns back to the last user message to allow regeneration.
 * Never walks past protected init entries (STORY_START / prologue / epilogue)
 * or the target round.
 * @param {{ active_id?: string | null, log_store?: LogStore }} [deps={}]
 * @returns {Promise<void>}
 */
export async function regenerate(deps = {}) {
  const story_id = deps?.active_id ?? (await require_active());
  const logs = await load_log(story_id);
  const tail = logs.length > 0 ? logs[logs.length - 1] : null;
  const target_round = tail?.round ?? null;
  let found_user_turn = false;

  for (let index = logs.length - 1; index >= 0; index--) {
    const entry = logs[index];
    const is_protected_init = entry.meta?.type === "STORY_START" || entry.meta?.is_prologue || entry.meta?.is_epilogue || entry.meta?.is_prologue_image;
    if (target_round != null && entry.round != null && entry.round < target_round) break;

    if (!found_user_turn) {
      if (entry.role === "user") {
        found_user_turn = true;
        continue;
      }
      // Regenerating before the first user turn must stop at the protected
      // prologue instead of walking past it and deleting it as a stale tail.
      if (is_protected_init) break;
      if (is_telemetry_meta(entry.meta) && !is_protected_init) {
        if (target_round == null || entry.round === target_round) {
          await db.simulation_log.delete(entry.id);
          deps?.log_store?.remove?.(entry.id);
        }
        continue;
      }
      if (is_telemetry_meta(entry.meta)) {
        continue;
      }
      await db.simulation_log.delete(entry.id);
      deps?.log_store?.remove?.(entry.id);
    } else if (is_empty_narrative_message(entry.text, { attachments: entry.attachments, meta: entry.meta })) {
      await db.simulation_log.delete(entry.id);
      deps?.log_store?.remove?.(entry.id);
    }
  }
}
