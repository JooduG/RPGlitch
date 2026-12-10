/**
 * src/data/records.js
 * ============================================================================
 * 🧬 4-QUADRANT ENTITY RECORDS (pure, no runes; depends only on Rank 0
 * plus pure Rank 1: @config, @definitions, @simulation/dynamics, @utils)
 * ============================================================================
 *
 * Canonical entity normalization, factory, epistemic filtering and export.
 * Birth orchestration lives in `src/engine/lifecycle.js` (`create_entity_with_profile`);
 * profile structuring lives there too (`parse_entity_profile`).
 * Persistence lives in `./db.js` (cabinet), `./entity-repository.js` (entities)
 * and `./story-library.js` (stories + simulation logs).
 * ============================================================================
 */

import { DYNAMICS } from "@config";
import { ENTITY_TAXONOMY, TEMPORAL_KEYS } from "@definitions";
import { default_dynamics_for_scope } from "@simulation";
import { resolve_entity_type, generate_uuid, normalize_relational_brackets, sanitize_entity_id } from "@utils";

const RESERVED_PROFILE_KEYS = new Set(["profile_picture", "image", "id", "handle", "type"]);

/**
 * Clamps a dynamics number to an integer between 1 and 100.
 *
 * @param {any} value
 * @param {number} fallback
 * @returns {number}
 */
function clamp_dynamic(value, fallback = DYNAMICS.SCALE.MID) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(DYNAMICS.SCALE.MIN, Math.min(DYNAMICS.SCALE.MAX, Math.round(num)));
}

/**
 * Normalizes dynamics object for character or fractal.
 *
 * @param {any} raw_dynamics
 * @param {"character" | "fractal"} entity_type
 * @returns {Record<string, number>}
 */
function normalize_dynamics(raw_dynamics, entity_type) {
  const scope = resolve_entity_type(entity_type);
  const dynamics = typeof raw_dynamics === "object" && raw_dynamics !== null ? raw_dynamics : {};
  const normalized = {};
  for (const axis of Object.keys(default_dynamics_for_scope(scope))) {
    normalized[axis] = clamp_dynamic(dynamics[axis], DYNAMICS.SCALE.MID);
  }
  return normalized;
}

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

/**
 * Normalizes the immutable backend entity ID. Valid UUIDs pass through
 * (uppercased); anything else mints a fresh UUID. IDs are never user-edited.
 *
 * @param {any} raw_id
 * @returns {string}
 */
function normalize_entity_id(raw_id) {
  const canonical = raw_id != null ? String(raw_id).trim().toUpperCase() : "";
  return UUID_PATTERN.test(canonical) ? canonical : generate_uuid().toUpperCase();
}

/**
 * Normalizes the visible, editable `@handle` slug. Falls back to a
 * name-derived slug, then to "ENTITY" (roster validation flags real dupes).
 *
 * @param {any} raw_handle
 * @param {any} fallback_name
 * @returns {string}
 */
function normalize_entity_handle(raw_handle, fallback_name = "") {
  for (const candidate of [raw_handle, fallback_name]) {
    const cleaned = sanitize_entity_id(candidate ?? "");
    if (cleaned && ENTITY_TAXONOMY.id.pattern.test(cleaned)) return cleaned;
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
  const entity_type = resolve_entity_type(src.type);

  // Visual modifiers (image prompt draft, mirror flag, generation seeds) are
  // user data, not derived state: preserve them through normalize so profile
  // saves, reads, and the VisualWing never see them vanish. Missing pieces
  // get safe defaults so `char.modifiers.prompt` is always readable.
  const raw_modifiers = src.modifiers && typeof src.modifiers === "object" ? src.modifiers : {};
  const temporal_fields = Object.fromEntries(TEMPORAL_KEYS.map((key) => [key, normalize_temporal_field(src[key])]));

  return {
    id: normalize_entity_id(src.id),
    handle: normalize_entity_handle(src.handle ?? src.id, src.name),
    name: typeof src.name === "string" ? src.name.trim() : "Unnamed",
    type: entity_type,
    summary: typeof src.summary === "string" ? src.summary.trim() : "",
    profile_picture: typeof src.profile_picture === "string" ? src.profile_picture.trim() : "",
    signature_color: typeof src.signature_color === "string" ? src.signature_color.trim() : "",
    visual_style: typeof src.visual_style === "string" ? src.visual_style.trim() : "none",
    pov:
      entity_type === "fractal" ? "third"
      : src.pov === "third" ? "third"
      : "first",
    narrative_style: typeof src.narrative_style === "string" ? src.narrative_style.trim() : "cormac_mccarthy",
    tags: Array.isArray(src.tags) ? src.tags.map((t) => String(t).trim()).filter(Boolean) : [],
    voice: typeof src.voice === "object" && src.voice !== null ? { ...src.voice } : { name: "", cadence: "standard" },
    modifiers: {
      prompt: typeof raw_modifiers.prompt === "string" ? raw_modifiers.prompt : "",
      negative_prompt: typeof raw_modifiers.negative_prompt === "string" ? raw_modifiers.negative_prompt : "",
      flipped: Boolean(raw_modifiers.flipped),
      profile_picture_seed: raw_modifiers.profile_picture_seed ?? null,
      last_generated_seed: raw_modifiers.last_generated_seed ?? null,
    },
    created_at: Number(src.created_at) || Date.now(),
    updated_at: Number(src.updated_at) || Date.now(),

    // Flat 6-key temporal model (with canonical uppercase [@TARGET: ...] relations)
    ...temporal_fields,

    // Dynamics Sliders (1-100)
    dynamics: normalize_dynamics(src.dynamics, entity_type),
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
  const entity_type = resolve_entity_type(type);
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

    if (key === "tags" && Array.isArray(value)) {
      entity.tags = value
        .map((tag) => String(tag).trim())
        .filter(Boolean)
        .slice(0, 30);
    } else if (typeof value === "string") {
      const field = ENTITY_TAXONOMY[key];
      if (field?.temporal_quadrant) {
        const cleaned = normalize_temporal_field(value);
        if (!cleaned) continue;
        if (field.merge === "append") {
          const current = typeof entity[key] === "string" ? entity[key].trim() : "";
          entity[key] = current ? `${current} ${cleaned}` : cleaned;
        } else {
          entity[key] = cleaned;
        }
      } else if (key === "name") {
        entity.name = value.trim().slice(0, 80);
      } else {
        entity[key] = value;
      }
    }
  }

  return entity;
}
