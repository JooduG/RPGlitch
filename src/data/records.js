/**
 * src/data/records.js
 * ============================================================================
 * 🧬 4-QUADRANT ENTITY RECORDS (pure, no runes; depends only on Rank 0: @definitions, @utils)
 * ============================================================================
 *
 * Canonical entity normalization, factory, epistemic filtering and export.
 * Birth orchestration lives in `src/engine/lifecycle.js` (`create_entity_with_profile`);
 * profile structuring lives there too (`parse_entity_profile`).
 * Persistence lives in `./db.js` (cabinet), `./entity-repository.js` (entities)
 * and `./story-library.js` (stories + simulation logs).
 * ============================================================================
 */

import { FIELDS, FIELD_KEYS, HANDLE } from "@definitions";
import { normalize_relational_brackets } from "@simulation";
import { generate_uuid, sanitize_entity_id, sanitize_extracted_field } from "@utils";

const RESERVED_PROFILE_KEYS = new Set(["profile_picture", "image", "id", "handle", "type", "modifiers"]);

/**
 * Scalar entity keys a structured profile may set through the generic
 * string branch. Anything else (unknown keys, `modifiers`, string `tags`)
 * is ignored so extractor output can never corrupt the record shape.
 */
const PROFILE_SCALAR_KEYS = new Set(["summary", "signature_color", "pov"]);

/**
 * Normalizes a temporal string field: strips leading/trailing whitespace and
 * uppercases inline `@TARGET` tokens inside `[...]` brackets. Non-strings return `""`.
 *
 * @param {any} raw
 * @returns {string}
 */
function normalize_temporal_field(raw) {
  if (typeof raw !== "string") return "";
  return normalize_relational_brackets(raw.trim());
}

const UUID_PATTERN = /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/;
const PREMADE_ID_PATTERN = /^premade-[a-z0-9_-]+$/;

/**
 * Normalizes the immutable backend entity ID. Deterministic premade IDs
 * (`premade-<handle>`) pass through as-is (lowercase); valid UUIDs pass through
 * (uppercased); anything else mints a fresh UUID. IDs are never user-edited.
 *
 * @param {any} raw_id
 * @returns {string}
 */
function normalize_entity_id(raw_id) {
  const trimmed = raw_id != null ? String(raw_id).trim() : "";
  if (PREMADE_ID_PATTERN.test(trimmed)) return trimmed;
  const canonical = trimmed.toUpperCase();
  return UUID_PATTERN.test(canonical) ? canonical : generate_uuid().toUpperCase();
}

const PLACEHOLDER_HANDLES = new Set(["NEW_CHARACTER", "NEW_FRACTAL"]);

/**
 * Normalizes the visible, editable `@handle` slug. Falls back to a
 * name-derived slug, then to "ENTITY" (roster validation flags real dupes).
 *
 * @param {any} raw_handle
 * @param {any} fallback_name
 * @returns {string}
 */
function is_valid_handle(value) {
  return Boolean(value && value.length >= HANDLE.min && value.length <= HANDLE.max && HANDLE.pattern.test(value));
}

function normalize_entity_handle(raw_handle, fallback_name = "") {
  const cleaned_name = sanitize_entity_id(fallback_name ?? "");
  const has_real_name = Boolean(cleaned_name && !PLACEHOLDER_HANDLES.has(cleaned_name) && !UUID_PATTERN.test(cleaned_name) && is_valid_handle(cleaned_name));
  for (const candidate of [raw_handle, fallback_name]) {
    const cleaned = sanitize_entity_id(candidate ?? "");
    if (!cleaned || UUID_PATTERN.test(cleaned) || !is_valid_handle(cleaned)) continue;
    if (PLACEHOLDER_HANDLES.has(cleaned) && has_real_name) continue;
    return cleaned;
  }
  return "ENTITY";
}

/**
 * Enforces pure 4-quadrant multiline bracket strings across all fields.
 *
 * @param {object} raw - entity row
 * @returns {object} canonical entity
 */
export function normalize_entity(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const entity_type = String(src.type || "").toLowerCase() === "fractal" ? "fractal" : "character";

  // Visual modifiers (image prompt draft, mirror flag, generation seeds) are
  // user data, not derived state: preserve them through normalize so profile
  // saves, reads, and the VisualWing never see them vanish. Missing pieces
  // get safe defaults so `char.modifiers.prompt` is always readable.
  const raw_modifiers = src.modifiers && typeof src.modifiers === "object" ? src.modifiers : {};
  const temporal_fields = Object.fromEntries(FIELD_KEYS.map((key) => [key, normalize_temporal_field(src[key])]));

  return {
    id: normalize_entity_id(src.id),
    handle: normalize_entity_handle(src.handle ?? src.id, src.name),
    name: typeof src.name === "string" ? src.name.trim() : "Unnamed",
    type: entity_type,
    summary: typeof src.summary === "string" ? src.summary.trim() : "",
    profile_picture: typeof src.profile_picture === "string" ? src.profile_picture.trim() : "",
    signature_color: typeof src.signature_color === "string" ? src.signature_color.trim() : "",
    pov:
      entity_type === "fractal" ? "third"
      : src.pov === "third" ? "third"
      : "first",
    tags: Array.isArray(src.tags) ? src.tags.map((t) => String(t).trim()).filter(Boolean) : [],
    modifiers: {
      prompt: typeof raw_modifiers.prompt === "string" ? raw_modifiers.prompt : "",
      flipped: Boolean(raw_modifiers.flipped),
      profile_picture_seed: raw_modifiers.profile_picture_seed === 0 ? null : (raw_modifiers.profile_picture_seed ?? null),
      last_generated_seed: raw_modifiers.last_generated_seed ?? null,
    },
    created_at: Number(src.created_at) || Date.now(),
    updated_at: Number(src.updated_at) || Date.now(),

    // Flat 6-key temporal model (with canonical uppercase [@TARGET: ...] relations)
    ...temporal_fields,
  };
}

/**
 * Creates a brand-new entity conforming to the 4-quadrant schema.
 *
 * @param {"character" | "fractal"} type
 * @param {object} [overrides={}]
 * @returns {object} fresh entity
 */
export function create_entity(type = "character", overrides = {}) {
  const entity_type = String(type || "").toLowerCase() === "fractal" ? "fractal" : "character";
  return normalize_entity({ name: entity_type === "character" ? "New Character" : "New Fractal", type: entity_type, ...overrides });
}

/**
 * Strips volatile persistence metadata (`created_at`, `updated_at`) from a
 * normalized entity record for portable JSON export. The backend `id` and
 * readable `handle` travel with the export so a re-import keeps working
 * references; imports without a valid UUID get a fresh one on normalize.
 *
 * @param {object} entity
 * @returns {object} cloned entity without volatile persistence metadata
 */
export function serialize_entity_for_export(entity) {
  const normalized = normalize_entity(entity);
  const { created_at: _created_at, updated_at: _updated_at, ...exportable } = normalized;
  return exportable;
}

/**
 * Applies a flat structured profile onto a freshly created entity, mapping flat
 * keys onto the flat 6-key temporal schema. Mutates and returns `entity`.
 *
 * @param {any} entity
 * @param {Object} profile
 * @returns {any}
 */
export function apply_profile_to_entity(entity, profile) {
  if (!profile || typeof profile !== "object") return entity;

  for (const [key, value] of Object.entries(profile)) {
    // Identity/asset keys are set by the orchestrator, never by the profile.
    if (RESERVED_PROFILE_KEYS.has(key)) continue;

    if (key === "tags") {
      if (Array.isArray(value)) {
        entity.tags = value
          .map((tag) => String(tag).trim())
          .filter(Boolean)
          .slice(0, 30);
      }
      continue;
    } else if (typeof value === "string") {
      const cleaned_value = sanitize_extracted_field(value);
      if (!cleaned_value) continue;
      const field = FIELDS[key];
      if (field) {
        const cleaned = normalize_temporal_field(cleaned_value);
        if (!cleaned) continue;
        if (field.merge === "append") {
          const current = typeof entity[key] === "string" ? entity[key].trim() : "";
          entity[key] = current ? `${current} ${cleaned}` : cleaned;
        } else {
          entity[key] = cleaned;
        }
      } else if (key === "name") {
        const lower = cleaned_value.toLowerCase();
        if (lower !== "new character" && lower !== "new fractal") {
          entity.name = cleaned_value.slice(0, 80);
        }
      } else if (PROFILE_SCALAR_KEYS.has(key)) {
        entity[key] = cleaned_value;
      }
    }
  }

  return entity;
}
