/**
 * @file src/ui/Profile.svelte.js
 * Reactive controller for entity editing.
 */
import { normalize_entity as normalize, repoint_entity_handle } from "@data";
import { FIELDS, FIELD_KEYS, HANDLE } from "@definitions";
import { parse_entity_profile } from "@engine";
import { motion } from "@media";
import { app, session } from "@state";
import { parse_tagged_fields } from "@simulation";
import { normalize_relational_brackets } from "@simulation";
import { sanitize_entity_id, is_reserved_macro, normalize_comma_spacing } from "@utils";

const HANDLE_HINT = `${HANDLE.min}–${HANDLE.max} uppercase letters, digits, _ or -`;
import { SvelteSet } from "svelte/reactivity";

const DEFAULT_FIELD = "visual-prompt";

/** Normalizes a raw field value (string, array of entries, or scalar) to plain text. */
export function normalize_field_value(raw_val) {
  if (typeof raw_val === "string") return raw_val;
  if (Array.isArray(raw_val)) {
    return raw_val
      .map((item) => (typeof item === "object" ? item?.content || item?.directive || "" : String(item || "")))
      .filter(Boolean)
      .join("\n");
  }
  return raw_val || "";
}

/** Parses bracketed field text into a standardized key -> value(s) record with visibility markers. */
export function parse_bracket_field(raw) {
  if (!raw || typeof raw !== "string") return null;
  const entries = parse_tagged_fields(raw);
  if (!entries.length) return null;
  const standardized = {};
  for (const entry of entries) {
    const value = normalize_comma_spacing(entry.value);
    const formatted = entry.visibility === "hide" ? `${value} | hide` : value;
    const existing = standardized[entry.key];
    if (existing === undefined) {
      standardized[entry.key] = formatted;
    } else if (Array.isArray(existing)) {
      existing.push(formatted);
    } else {
      standardized[entry.key] = [existing, formatted];
    }
  }
  return standardized;
}

export class ProfileState {
  is_editing = $state(false);
  is_saving = $state(false);
  show_delete_confirm = $state(false);
  is_packing_up = $state(false);
  active_field = $state(DEFAULT_FIELD);
  /** @type {SvelteSet<string>} */
  busy_fields = new SvelteSet();
  /** @type {any} */
  char = $state(null);

  _user_mutated = $state(false);
  _original_handle = null;
  _pending_swap = null;

  /** @type {string | null} */
  draft_handle = $state(null);
  /** @type {string | null} */
  draft_name = $state(null);
  identity_error = $state("");
  pending_swap_confirm = $state(false);

  constructor() {
    this.char = normalize(app.editing_entity || session.active_user);
    if (this.is_unsaved_draft && this.can_edit) {
      this.is_editing = true;
      this.sync_identity_drafts();
    }
  }

  get handle_valid() {
    return Boolean(this.char) && this.validate_handle(this.char.handle).ok;
  }

  get name_valid() {
    return Boolean(this.char) && String(this.char.name || "").trim().length > 0;
  }

  get identity_valid() {
    return this.handle_valid && this.name_valid;
  }

  get is_dirty() {
    return this.is_editing && this._user_mutated;
  }

  get can_edit() {
    if (app.settings.dev_mode || !this.char?.id) return true;
    return !app.claimed_entity_ids.has(String(this.char.id));
  }

  /**
   * Validates an entity handle against format, reserved role macros, and roster uniqueness.
   * The backend `id` (UUID) is immutable; this validates only the visible `@handle`.
   * @param {any} raw_handle
   * @returns {{ ok: boolean, cleaned: string, error: string }}
   */
  validate_handle(raw_handle) {
    const cleaned = sanitize_entity_id(raw_handle);
    if (cleaned.length < HANDLE.min || cleaned.length > HANDLE.max || !HANDLE.pattern.test(String(cleaned ?? ""))) {
      return { ok: false, cleaned, error: HANDLE_HINT };
    }
    if (is_reserved_macro(cleaned)) {
      return { ok: false, cleaned, error: `@${cleaned} is a reserved macro.` };
    }

    const original_upper = String(this._original_handle ?? this.char?.handle ?? "")
      .trim()
      .toUpperCase();
    const roster = [...(Array.isArray(app.characters) ? app.characters : []), ...(Array.isArray(app.fractal_list) ? app.fractal_list : [])];
    const duplicate = roster.some((ent) => {
      const existing_upper = String(ent?.handle || "")
        .trim()
        .toUpperCase();
      return existing_upper === cleaned && existing_upper !== original_upper;
    });
    if (duplicate) {
      return { ok: false, cleaned, error: `@${cleaned} is already in use.` };
    }

    return { ok: true, cleaned, error: "" };
  }

  sync_identity_drafts() {
    this._original_handle = this.char ? String(this.char.handle || "") : null;
    this.draft_handle = this.char ? sanitize_entity_id(this.char.handle) : "";
    this.draft_name = this.char ? String(this.char.name || "") : "";
    this.identity_error = "";
  }

  clear_identity_drafts() {
    this._original_handle = null;
    this.draft_handle = null;
    this.draft_name = null;
    this.identity_error = "";
  }

  commit_draft_handle() {
    if (this.draft_handle == null) return true;
    const { ok, cleaned, error } = this.validate_handle(this.draft_handle);
    if (cleaned !== this.draft_handle) this.draft_handle = cleaned;
    if (!ok) {
      this.identity_error = error;
      return false;
    }
    if (this.char && this.char.handle !== cleaned) {
      this.char.handle = cleaned;
      this._user_mutated = true;
    }
    this.identity_error = "";
    return true;
  }

  commit_draft_name() {
    if (this.draft_name == null) return true;
    const cleaned = String(this.draft_name).trim();
    if (!cleaned) {
      this.identity_error = "Name is required.";
      return false;
    }
    if (cleaned !== this.draft_name) this.draft_name = cleaned;
    if (this.char && this.char.name !== cleaned) {
      this.char.name = cleaned;
      this._user_mutated = true;
    }
    return true;
  }

  mark_mutated() {
    queueMicrotask(() => {
      this._user_mutated = true;
    });
  }

  start_editing() {
    if (!this.can_edit) return;
    this._user_mutated = false;
    this.is_editing = true;
    this.sync_identity_drafts();
  }

  get is_unsaved_draft() {
    const id = this.char?.id;
    if (!id) return false;
    return !(app.characters || []).some((e) => e.id === id) && !(app.fractal_list || []).some((e) => e.id === id);
  }

  sync() {
    if (!app.editing_entity || app.editing_entity.id === this.char?.id) return;
    if (this.is_dirty) {
      this._pending_swap = app.editing_entity;
      this.pending_swap_confirm = true;
      return;
    }
    this.char = normalize(app.editing_entity);
    this.reset_active_field();
    this._user_mutated = false;
    if (this.is_unsaved_draft && this.can_edit) {
      this.is_editing = true;
      this.sync_identity_drafts();
    } else if (this.is_editing) this.sync_identity_drafts();
    else this.clear_identity_drafts();
  }

  confirm_swap() {
    const next = this._pending_swap;
    this._pending_swap = null;
    this.pending_swap_confirm = false;
    if (!next) return;
    this.is_editing = false;
    this._user_mutated = false;
    this.char = normalize(next);
    this.reset_active_field();
    this.clear_identity_drafts();
  }

  reject_swap() {
    this._pending_swap = null;
    this.pending_swap_confirm = false;
    if (app.editing_entity && app.editing_entity.id !== this.char?.id) {
      app.editing_entity = this.char;
    }
  }

  get_safe_value(key) {
    if (!this.char) return "";
    return this.char[key] ?? "";
  }

  set_field_value(key, value) {
    if (!this.char) return;
    this.char[key] = value;
    this._user_mutated = true;
  }

  async handle_close(entity_type = "character") {
    if (this.is_packing_up) return false;
    if (this.is_editing) {
      if (this._user_mutated) {
        const ok = await this.save(entity_type);
        if (!ok) return false;
      } else if (this.is_unsaved_draft) {
        this.is_editing = false;
        this.reset_active_field();
        this.clear_identity_drafts();
        app.toggle_profile(false);
        return true;
      } else {
        this.is_editing = false;
        this.reset_active_field();
        this.clear_identity_drafts();
      }
      return false;
    }
    if (app.settings.dev_mode && !motion.is_reduced) {
      this.is_packing_up = true;
      setTimeout(() => {
        this.is_packing_up = false;
        app.toggle_profile(false);
      }, 500);
    } else {
      app.toggle_profile(false);
    }
    return true;
  }

  cancel() {
    if (this.is_unsaved_draft) {
      this.is_editing = false;
      this._user_mutated = false;
      this.reset_active_field();
      this.clear_identity_drafts();
      app.toggle_profile(false);
      return;
    }
    this.is_editing = false;
    this.char = normalize(app.editing_entity || session.active_user);
    this._user_mutated = false;
    this.reset_active_field();
    this.clear_identity_drafts();
  }

  set_active_field(key) {
    this.active_field = key || "";
  }

  reset_active_field() {
    this.active_field = DEFAULT_FIELD;
  }

  async save(entity_type) {
    if (this.is_saving) return false;
    if (!this.commit_draft_handle()) {
      this.is_editing = true;
      return false;
    }
    if (!this.commit_draft_name() || !this.identity_valid) {
      if (!this.identity_error) {
        this.identity_error = !this.handle_valid ? HANDLE_HINT : "Name is required.";
      }
      this.is_editing = true;
      return false;
    }

    const resolved_type = String(entity_type || "").toLowerCase() === "fractal" ? "fractal" : "character";
    this.identity_error = "";
    this.is_editing = false;
    this.is_saving = true;

    try {
      // Backend `id` is immutable: save in place, then re-point `@OLD`
      // references to `@NEW` across the roster when the handle changed.
      const prev_handle = this._original_handle;
      const next_handle = this.char.handle;
      const was_unsaved = this.is_unsaved_draft;

      await session.save_entity(this.char);
      if (prev_handle && next_handle && prev_handle !== next_handle) {
        await repoint_entity_handle(prev_handle, next_handle, this.char.id);
      }

      await app.load_entities();

      const entity_id = this.char.id;
      const list = resolved_type === "character" ? app.characters : app.fractal_list;
      const updated = Array.isArray(list) ? list.find((e) => e.id === entity_id) : null;

      if (was_unsaved && updated && app.editing_slot && app.editing_slot !== "none") {
        app.select_entity(app.editing_slot, updated);
      } else if (resolved_type === "character") {
        if (app.selected_ai?.id === entity_id) app.selected_ai = updated;
        if (app.selected_user?.id === entity_id) app.selected_user = updated;
      } else if (app.selected_fractal?.id === entity_id) {
        app.selected_fractal = updated;
      }

      if (updated) app.editing_entity = updated;
      this._user_mutated = false;
      this.clear_identity_drafts();
      return true;
    } catch (error) {
      console.error("Failed to save profile:", error);
      this.is_editing = true;
      return false;
    } finally {
      this.is_saving = false;
    }
  }

  async delete(entity_type) {
    if (!this.char?.id) return;
    const resolved_type = String(entity_type || "").toLowerCase() === "fractal" ? "fractal" : "character";
    try {
      await session.delete_entity(resolved_type, this.char.id);
      if (resolved_type === "character") {
        if (app.selected_ai?.id === this.char.id) app.selected_ai = null;
        if (app.selected_user?.id === this.char.id) app.selected_user = null;
      } else if (app.selected_fractal?.id === this.char.id) {
        app.selected_fractal = null;
      }
      await app.load_entities();
      app.toggle_profile(false);
    } catch (error) {
      console.error("Failed to delete entity:", error);
    }
  }

  _apply_enhanced_field(key, raw_value) {
    if (!raw_value) return false;
    this.char[key] = normalize_relational_brackets(String(raw_value).trim());
    return true;
  }

  async enhance(key, value) {
    if (!value || this.busy_fields.has(key)) return;
    const type = String(this.char?.type || "").toLowerCase() === "fractal" ? "fractal" : "character";
    if (!FIELDS[key]) return;

    this.busy_fields.add(key);
    try {
      const structured = await parse_entity_profile(`Field: "${key}"\nCurrent Value: "${value}"\nEntity: ${this.char.name || "Entity"} (${type})`, type);
      if (!structured) return;
      if (this._apply_enhanced_field(key, structured[key])) this._user_mutated = true;
    } catch (error) {
      console.error("Enhance failed:", error);
    } finally {
      this.busy_fields.delete(key);
    }
  }

  async enhance_profile(entity_type) {
    if (this.is_saving) return;
    const resolved_type = String(entity_type || "").toLowerCase() === "fractal" ? "fractal" : "character";
    this.is_saving = true;
    const locked_paths = [...FIELD_KEYS, "summary"];
    for (const path of locked_paths) this.busy_fields.add(path);

    try {
      const structured = await parse_entity_profile(this.char, resolved_type);
      if (structured) {
        for (const key of FIELD_KEYS) this._apply_enhanced_field(key, structured[key]);
        this._user_mutated = true;
      }
    } catch (error) {
      console.error("Enhance profile failed:", error);
    } finally {
      for (const path of locked_paths) this.busy_fields.delete(path);
      this.is_saving = false;
    }
  }

  async set_image(data_url) {
    if (!this.char || typeof data_url !== "string") return;
    const clean_url = data_url.trim();
    this.char.profile_picture = clean_url;
    if (this.char.id) {
      const type = String(this.char?.type || "").toLowerCase() === "fractal" ? "fractal" : "character";
      await session.update_entity(type, this.char.id, { profile_picture: clean_url });
      this._user_mutated = true;
    }
  }
}
