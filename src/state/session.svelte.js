/**
 * @file src/state/session.svelte.js
 * Unified active story session, cast/dynamics kernel, reactive feed, and
 * persistence synchronization store (Rank 3, state).
 *
 * Imports `./interface.svelte.js` and `./execution.svelte.js` strictly one-way
 * so no circular imports, `_app_sink`, or `main.js` boot hooks are needed.
 */

import {
  clear_active_session_id,
  clear_round_checkpoint,
  coerce_numeric_key,
  db,
  delete_log_attachment,
  delete_log_entry,
  edit_log_entry,
  entities,
  get_active_session_id,
  load_log as load_story_log,
  load_round_checkpoint,
  log_message as write_log_message,
  mark_caretaken as write_mark_caretaken,
  normalize_entity,
  patch_log_meta as write_patch_log_meta,
  set_active_session_id,
  update_log_attachment,
} from "@data";
import { decompose_story_title, is_empty_narrative_message, match_speaker_snapshots } from "@simulation";
import { get_signature_color } from "@utils";
import { execution } from "./execution.svelte.js";
import { app } from "./interface.svelte.js";

/**
 * @typedef {Object} SimulationEntity
 * @property {string | number | null} id
 * @property {string} [handle]
 * @property {string} name
 * @property {string} [type]
 * @property {'first' | 'third'} [pov]
 * @property {string} [summary]
 * @property {string} [eternal_physical]
 * @property {string} [eternal_non_physical]
 * @property {string} [present_physical]
 * @property {string} [present_non_physical]
 * @property {string} [future]
 * @property {string} [past]
 * @property {string | null} [profile_picture]
 * @property {string} [signature_color]
 * @property {Record<string, any>} [modifiers]
 */

/**
 * @typedef {Object} LogEntry
 * @property {string | number} [id]
 * @property {'user' | 'ai' | 'fractal' | 'system' | 'narrator' | string} role
 * @property {string} [type]
 * @property {string} text
 * @property {string} [turn_type]
 * @property {string} [character_name]
 * @property {string | null} [entity_id]
 * @property {number} [round]
 * @property {Record<string, any>} [meta]
 * @property {number} [created_at]
 * @property {string} [story_id]
 * @property {string | Date | number} [timestamp]
 * @property {any[]} [attachments]
 */

export class SessionStore {
  // ACTIVE SESSION & CHRONOLOGY
  /** @type {string | number | null} */
  active_id = $state(null);
  /** @type {Record<string, any> | null} */
  active_story = $state(null);
  round = $state(0);
  back_shot_cursor = $state(0);

  // ACTIVE CAST & STORY DYNAMICS
  /** @type {SimulationEntity | null} */
  active_user = $state(null);
  /** @type {SimulationEntity | null} */
  active_ai = $state(null);
  /** @type {SimulationEntity | null} */
  active_fractal = $state(null);

  // MEMOIZED ENTITY COLLECTIONS
  #known_entities = $derived.by(() => {
    return [this.active_ai, this.active_user, this.active_fractal, ...(app.characters || []), ...(app.fractal_list || [])].filter(Boolean);
  });

  #display_entities = $derived.by(() => {
    const resolved_fractal = this.active_fractal?.id && this.active_fractal.id !== "active_fractal" ? this.active_fractal : app.selected_fractal;

    return { AI: this.active_ai || app.selected_ai, USER: this.active_user || app.selected_user, FRACTAL: resolved_fractal, ALL: this.#known_entities };
  });

  get known_entities() {
    return this.#known_entities;
  }

  get display_entities() {
    return this.#display_entities;
  }

  /**
   * Resolves the live entity for a feed row (`ChatBubble` / `ImageBubble`).
   * @param {string} sender
   */
  resolve_feed_entity(sender) {
    if (sender === "user") return this.active_user || app.selected_user;
    if (sender === "ai") return this.active_ai || app.selected_ai;
    if (sender === "fractal") {
      return this.#display_entities.FRACTAL;
    }
    return null;
  }

  /**
   * Resolves the header signature color for a feed row (`ChatBubble` / `ImageBubble`).
   * @param {string} sender
   */
  sender_signature_color(sender) {
    return get_signature_color(this.resolve_feed_entity(sender), sender === "system" ? "var(--color-frozen)" : "var(--color-gunmetal)");
  }

  // REACTIVE SIMULATION FEED
  /** @type {LogEntry[]} */
  feed = $state([]);
  /** @type {Set<string | number>} */
  #id_set = new Set();
  /** @type {string | number | null} */
  #last_story_id = null;

  // AUTO-SAVE LIFECYCLE
  /** @type {(() => void) | null} */
  #effects_cleanup = null;
  #hydrated = $state(false);
  #auto_save_suspended = false;

  init_effects() {
    if (this.#effects_cleanup) return;
    this.#effects_cleanup = $effect.root(() => {
      $effect(() => {
        const current_round = this.round;
        if (this.#hydrated && !this.#auto_save_suspended && this.active_id) {
          this.#persist_story_snapshot(current_round).catch((error) => console.error("[Session] Auto-save failed:", error));
        }
      });
    });
  }

  teardown_effects() {
    if (this.#effects_cleanup) {
      this.#effects_cleanup();
      this.#effects_cleanup = null;
    }
  }

  /**
   * Resets ephemeral session state for isolated test suites.
   */
  reset_for_testing() {
    this.#hydrated = false;
    this.#auto_save_suspended = false;
    this.active_id = null;
    this.active_story = null;
    this.active_ai = null;
    this.active_user = null;
    this.active_fractal = null;
    this.round = 0;
    this.back_shot_cursor = 0;
    this.#last_story_id = null;
    this.feed = [];
    this.#id_set.clear();
  }

  // [FEED NOTIFICATION SINK & CACHE]

  /**
   * Synchronizes in-memory feed with persistence for the given story.
   * @param {string | number | null} [story_id=null]
   */
  async refresh_feed(story_id = null) {
    const effective_story_id = story_id ?? this.active_id ?? this.#last_story_id;
    if (!effective_story_id) {
      this.feed = [];
      this.#id_set.clear();
      return;
    }
    this.#last_story_id = effective_story_id;

    const messages = await load_story_log(effective_story_id);
    this.feed = messages;
    this.#id_set = new Set(messages.filter((m) => m.id != null).map((m) => String(m.id)));
  }

  /**
   * Appends a log entry to the reactive feed if not already present.
   * Implements `log_store.add` for `@data/session.js`.
   * @param {LogEntry} entry
   * @param {{ AI?: any, USER?: any, FRACTAL?: any } | null} [snapshots=null]
   */
  add(entry, snapshots = null) {
    if (entry.id != null && this.#id_set.has(String(entry.id))) return;
    if (entry.id != null) this.#id_set.add(String(entry.id));
    if (entry.entity_id == null && entry.character_name) {
      const stamped = match_speaker_snapshots(snapshots, entry.character_name);
      if (stamped) entry = { ...entry, entity_id: stamped };
    }
    this.feed.push(entry);
  }

  /**
   * Updates an existing entry in the in-memory feed.
   * Implements `log_store.update` for `@data/session.js`.
   * @param {string | number} id
   * @param {Partial<LogEntry>} updates
   */
  update(id, updates) {
    const target = this.feed.find((entry) => String(entry.id) === String(id));
    if (target) {
      Object.assign(target, updates);
    }
  }

  /**
   * Removes an entry from the in-memory feed by identifier.
   * Implements `log_store.remove` for `@data/session.js`.
   * @param {string | number} id
   */
  remove(id) {
    const index = this.feed.findIndex((entry) => String(entry.id) === String(id));
    if (index !== -1) {
      const removed_id = this.feed[index].id;
      this.feed.splice(index, 1);
      if (removed_id != null) this.#id_set.delete(String(removed_id));
    }
  }

  // [SESSION POINTER & STORY LIFECYCLE]

  /**
   * Sets the active session ID, persists it, syncs cast/dynamics, and refreshes feed.
   * @param {string | number} id
   */
  async set_active(id) {
    this.active_id = id;
    await set_active_session_id(id);
    await this.sync(id);
    await this.refresh_feed(id);
  }

  /**
   * Clears active session state, aborts any in-flight turn, and clears the reactive feed.
   */
  async clear_active() {
    execution.interrupt();
    execution.end_stream();
    this.active_id = null;
    this.active_story = null;
    this.#hydrated = false;
    execution.unlock();
    await clear_active_session_id();
    this.feed = [];
    this.#id_set.clear();
  }

  // [LOG & TURN MESSAGE CRUD]

  /**
   * @param {string} text
   * @param {string} role
   * @param {string} character_name
   * @param {Record<string, any>} [options={}]
   */
  async log_message(text, role, character_name, options = {}) {
    const snapshotted = { ...options };
    if (snapshotted.meta) snapshotted.meta = $state.snapshot(snapshotted.meta);
    if (snapshotted.attachments && snapshotted.attachments.length > 0) snapshotted.attachments = $state.snapshot(snapshotted.attachments);
    if (snapshotted.snapshots) snapshotted.snapshots = $state.snapshot(snapshotted.snapshots);
    return await write_log_message(text, role, character_name, snapshotted, { log_store: this });
  }

  /** @param {string | number} id */
  async delete_entry(id) {
    await delete_log_entry(id, { log_store: this });
    // A deleted newest turn must not leak its round increment: when the
    // counter sits past every persisted entry (e.g. a garbled send deleted
    // before any reply), re-derive it from the feed so the resend reuses
    // the round instead of drifting every later entry by one.
    const max_round = this.feed.reduce((max, entry) => Math.max(max, Number(entry?.round) || 0), 0);
    if (max_round < Number(this.round || 0)) this.round = max_round;
  }

  /**
   * @param {string | number} id
   * @param {string} new_text
   * @param {Record<string, any> | null} [meta_patch=null]
   */
  async edit_entry(id, new_text, meta_patch = null) {
    await edit_log_entry(id, new_text, meta_patch, { log_store: this });
  }

  /**
   * @param {string | number} id
   * @param {Record<string, any>} meta_patch
   */
  async patch_entry_meta(id, meta_patch) {
    await write_patch_log_meta(id, meta_patch, { log_store: this });
  }

  /**
   * @param {Array<string | number>} ids
   * @param {string} entity_key
   */
  async mark_caretaken(ids, entity_key) {
    await write_mark_caretaken(ids, entity_key, { log_store: this });
  }

  /**
   * @param {string | number} id
   * @param {number} attachment_index
   * @param {Record<string, any>} new_attachment
   */
  async update_attachment(id, attachment_index, new_attachment) {
    await update_log_attachment(id, attachment_index, $state.snapshot(new_attachment), { log_store: this });
  }

  /**
   * @param {string | number} id
   * @param {number} attachment_index
   */
  async delete_attachment(id, attachment_index) {
    await delete_log_attachment(id, attachment_index, { log_store: this });
    const target = this.feed.find((entry) => String(entry.id) === String(id));
    // Mirror the persistence predicate exactly: a row the DB keeps (telemetry
    // meta, remaining attachments) must stay in the feed too.
    if (!target || is_empty_narrative_message(target.text, { attachments: target.attachments, meta: target.meta })) {
      this.remove(id);
    }
  }

  // [DATABASE SYNCHRONIZATION & ENTITY PERSISTENCE]

  /**
   * Hydrates active cast, story chronology, dynamics, and title from IndexedDB.
   * Never overwrites `app.selected_*` storyboard draft slots.
   * @param {string | number | null} [active_story_id=null]
   */
  async sync(active_story_id = null) {
    this.#auto_save_suspended = true;
    try {
      let resolved_id = active_story_id ? String(active_story_id) : (this.active_id ?? null);

      if (!resolved_id) {
        const stored_id = await get_active_session_id();
        if (stored_id) resolved_id = stored_id;
        else return;
      }

      this.active_id = String(resolved_id);
      const active_id = this.active_id;

      const db_key = coerce_numeric_key(active_id);
      const story = await db.stories.get(db_key);
      if (!story) {
        this.active_story = null;
        this.active_user = null;
        this.active_ai = null;
        this.active_fractal = null;
        clear_round_checkpoint();
        return;
      }

      if (story.round != null) this.round = story.round;
      const round_override = load_round_checkpoint(active_id);
      if (typeof round_override === "number" && round_override > (story.round ?? 0)) {
        this.round = round_override;
      }

      const snapshots = story.entity_snapshots && typeof story.entity_snapshots === "object" ? story.entity_snapshots : null;
      const has_snapshot = (slot) => snapshots?.[slot] && typeof snapshots[slot] === "object" && Object.keys(snapshots[slot]).length > 0;

      const [user_data, ai_data, fractal_data] = await Promise.all([
        has_snapshot("user") ?
          Promise.resolve(normalize_entity(snapshots.user))
        : /** @type {Promise<SimulationEntity | null>} */ (entities.get(story.user_id, "character")),
        has_snapshot("ai") ?
          Promise.resolve(normalize_entity(snapshots.ai))
        : /** @type {Promise<SimulationEntity | null>} */ (entities.get(story.ai_id || "unknown_ai", "character")),
        has_snapshot("fractal") ?
          Promise.resolve(normalize_entity(snapshots.fractal))
        : /** @type {Promise<SimulationEntity | null>} */ (entities.get(story.fractal_id, "fractal")),
      ]);

      // Missing cast records must clear the slot, never leak the previous
      // story's cast into this session.
      this.active_user = user_data ? { ...user_data } : null;

      this.active_ai = ai_data || null;
      this.active_fractal = fractal_data ? { ...fractal_data } : null;

      if (story.title) {
        const parts = decompose_story_title(story.title, {
          ai: this.active_ai,
          user: this.active_user,
          fractal: this.active_fractal,
          get_color: get_signature_color,
        });
        app.set_active_story_title(story.title, parts);
      }

      this.active_story = story;
      this.#hydrated = true;
      clear_round_checkpoint();
    } finally {
      this.#auto_save_suspended = false;
    }
  }

  /**
   * @param {number} target_round
   */
  async #persist_story_snapshot(target_round) {
    await db.stories.update(coerce_numeric_key(this.active_id), { round: target_round, last_played: Date.now(), updated_at: Date.now() });
  }

  /** @param {number | null} [round=null] */
  async save(round = null) {
    if (this.active_id == null) return;
    try {
      const target_round = typeof round === "number" ? round : this.round;
      await this.#persist_story_snapshot(target_round);
      app.stories_version += 1;
    } catch (error) {
      console.error("[Session] Story save failed:", error);
    }
  }

  /**
   * @param {SimulationEntity} entity
   * @param {{ story_only?: boolean }} [options={}]
   */
  async save_entity(entity, { story_only = false } = {}) {
    try {
      const entity_payload = $state.snapshot(entity);
      if (!story_only) {
        await entities.upsert(entity_payload);
      }

      if (this.active_id != null && this.active_story) {
        const slot_patch = {};
        if (this.active_ai?.id === entity.id) slot_patch.ai = entity_payload;
        if (this.active_user?.id === entity.id) slot_patch.user = entity_payload;
        if (this.active_fractal?.id === entity.id) slot_patch.fractal = entity_payload;

        if (Object.keys(slot_patch).length > 0) {
          const current_snapshots =
            this.active_story.entity_snapshots && typeof this.active_story.entity_snapshots === "object" ?
              $state.snapshot(this.active_story.entity_snapshots)
            : {};
          this.active_story.entity_snapshots = { ...current_snapshots, ...slot_patch };

          const story_key = coerce_numeric_key(this.active_id);
          await db.transaction("rw", db.stories, async () => {
            const row = await db.stories.get(story_key);
            const merged = { ...(row?.entity_snapshots && typeof row.entity_snapshots === "object" ? row.entity_snapshots : {}), ...slot_patch };
            await db.stories.update(story_key, { entity_snapshots: merged, updated_at: Date.now() });
          });
        }
      }

      if (this.active_ai?.id === entity.id) Object.assign(this.active_ai, entity);
      if (this.active_user?.id === entity.id) Object.assign(this.active_user, entity);
      if (this.active_fractal?.id === entity.id) Object.assign(this.active_fractal, entity);
    } catch (error) {
      console.error("[Session] Entity save failed:", error);
      throw error;
    }
  }

  /**
   * @param {'character' | 'fractal' | 'story'} type
   * @param {string | number} id
   * @param {Record<string, any>} data
   */
  async update_entity(type, id, data) {
    if (type === "story") {
      const payload = $state.snapshot(data);
      await db.stories.update(coerce_numeric_key(id), payload);
      app.stories_version += 1;
      if (this.active_id != null && String(this.active_id) === String(id) && this.active_story) {
        Object.assign(this.active_story, payload);
      }
    } else {
      const payload = { ...$state.snapshot(data), updated_at: Date.now() };
      await entities.update(String(id), payload);
      for (const target of new Set([this.active_user, this.active_ai, this.active_fractal])) {
        if (target && String(target.id) === String(id)) Object.assign(target, payload);
      }
    }
  }

  /**
   * @param {'character' | 'fractal'} type
   * @param {string | number} id
   */
  async delete_entity(type, id) {
    try {
      await entities.delete(String(id));
      if (type === "character") {
        if (this.active_ai?.id === id) this.active_ai = null;
        if (this.active_user?.id === id) this.active_user = null;
      } else if (this.active_fractal?.id === id) {
        this.active_fractal = null;
      }
    } catch (error) {
      console.error("[Session] Entity delete failed:", error);
      throw error;
    }
  }
}

export const session = new SessionStore();

session.init_effects();
