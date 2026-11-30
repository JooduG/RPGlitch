/**
 * src/definitions/profile-taxonomy.js
 * 📋 PROFILE TAXONOMY - Single Source of Truth for Entity Fields.
 *
 * Defines the canonical flat schema for all character and fractal fields:
 * - `PROFILE_FIELDS`: Single flat table for identity metadata + 6 temporal fields
 * - `TEMPORAL_KEYS`: Derived frozen list of the 6 temporal field keys
 * - `PROFILE_SECTIONS_BY_TYPE`: Profile Studio UI layout grouped by quadrant
 * - `resolve_entity_type`, `canonicalize_field_key`, `atom_for`, `caretaker_brief`
 */

import { format_key_as_label } from "@utils";

// ── 1. Canonical Flat Field Taxonomy ──────────────────────────────────────────

export const PROFILE_FIELDS = Object.freeze({
  id: Object.freeze({
    label: "Entity Handle",
    description: "Unique @ID slug used to reference this entity in relational brackets and prompts (2-36 chars: A-Z, 0-9, _ or -).",
  }),
  name: Object.freeze({ label: "Name", description: "Entity name string" }),
  description: Object.freeze({ label: "Description", description: "HUMAN EYES ONLY: internal notes / OOC summary (never used in simulation)" }),
  pov: Object.freeze({ label: "Point of View", description: "Narrative perspective: 1st_person ('I') vs 3rd_person ('He/She/They')" }),

  eternal_physical: Object.freeze({
    quadrant: "eternal",
    column: "Physical",
    character: Object.freeze({
      label: "Physical Appearance",
      aliases: Object.freeze(["appearance"]),
      description:
        "Permanent visual truth (gender, age, ethnicity, build, face, eyes, hair, scars). Anchors diffusion synthesis without equipment or clothing.",
      directive: `[KEY: value] permanent biometrics (gender, age, ethnicity, build, face, eyes, hair, scars). Visible body details only - no clothing, equipment, or psychological traits.`,
    }),
    fractal: Object.freeze({
      label: "Environment",
      description: "Permanent macro-features, landmarks, terrain, architecture, and enduring scale. Governs visual setting synthesis.",
      directive: `[KEY: value] permanent geography (terrain, architecture, materials, landmarks, scale). Concrete visible landscape features only - no transient weather, lighting, or lore.`,
    }),
  }),

  eternal_non_physical: Object.freeze({
    quadrant: "eternal",
    column: "Non-Physical",
    character: Object.freeze({
      label: "Personality",
      description: "Timeless cognitive drivers, core beliefs, vocal cadence, and behavioural invariants. Never use keyword dumps - write lived traits.",
      directive: `[KEY: value] core beliefs, personality drivers, cognitive patterns, vocal tone, speech cadence, and communication tics. Bracketed traits only.`,
    }),
    fractal: Object.freeze({
      label: "Permanent Truths",
      aliases: Object.freeze(["metaphysical_truths"]),
      description: "Enduring physics, cultural taboos, governing laws, and environmental constants. Grounded lore over keyword lists.",
      directive: `[KEY: value] metaphysical substrate: governing laws, constant environmental forces, and physical constants. Bracketed truths only.`,
    }),
  }),

  present_physical: Object.freeze({
    quadrant: "present",
    column: "Physical",
    character: Object.freeze({
      label: "Current Look",
      description: "Immediate physical appearance, active attire, condition, posture, and held items. Use {Option A|Option B} for dynamic variants.",
      directive: `[KEY: value] current appearance (clothing, colors, expression, posture, condition, held). Use {Option A|Option B} for variables. Visible temporary items and poses only.`,
    }),
    fractal: Object.freeze({
      label: "Atmosphere",
      aliases: Object.freeze(["active_atmosphere"]),
      description: "Dynamic atmospheric conditions, lighting, active weather, and sensory ephemera. Use {Option A|Option B} for variations.",
      directive: `[KEY: value] current atmospheric state (lighting, weather, atmosphere, events). Use {Option A|Option B} for variables. Momentary sensory elements only.`,
    }),
  }),

  present_non_physical: Object.freeze({
    quadrant: "present",
    column: "Non-Physical",
    character: Object.freeze({
      label: "State of Mind",
      description: "Immediate psychological pressure, tactical focus, and present behavioural drivers under current scene tensions.",
      directive: `[KEY: value] immediate emotional pressure, active mental focus, and present behavioral drivers. Bracketed conditions only.`,
    }),
    fractal: Object.freeze({
      label: "Current State",
      description: "Momentary ecosystem shifts, active anomalies, social unrest, and immediate environmental pressures.",
      directive: `[KEY: value] current environmental state: active anomaly, immediate pressure, momentary shifts in physics or atmosphere. Bracketed state only.`,
    }),
  }),

  future: Object.freeze({
    quadrant: "future",
    character: Object.freeze({
      label: "Agenda",
      description: "Active standing agenda, impending choice, or converging tension propelling this entity into the next state change.",
      directive: `[KEY: value] active trajectory or standing agenda: clear intent, building pressure, or impending event driving this entity toward its next state change. Bracketed items only; no story scenes or dialogue.`,
    }),
    fractal: Object.freeze({
      label: "Trajectory",
      description: "Brewing cataclysms, impending ecological shifts, or converging anomalies driving the world toward its next epoch.",
      directive: `[KEY: value] environmental trajectory, building atmospheric pressure, impending environmental event, or anomaly apex driving this world toward its next state change. Bracketed items only.`,
    }),
  }),

  past: Object.freeze({
    quadrant: "past",
    merge: "append",
    character: Object.freeze({
      label: "Memories & Backstory",
      aliases: Object.freeze(["memories"]),
      description: "Settled precedents, canon facts, and emotional anchors ([KEY: fact | flags]). Ranked via pure numeric weights (w: 1-10).",
      directive: `Settled historical fact or precedent: [KEY: value | flags] (flags: 'hide' / 'show', 'w: 1-10'). Specific over vague; exclude transient moods or immediate dialogue.`,
    }),
    fractal: Object.freeze({
      label: "History",
      description: "Defining historical epochs, mythic origins, and settled cataclysms ([KEY: epoch | flags], w: 1-10).",
      directive: `Settled historical cataclysm, founding myth, or defining epoch: [KEY: value | flags] (flags: 'hide' / 'show', 'w: 1-10'). Specific over vague; exclude active weather or temporary conditions.`,
    }),
  }),
});

/** Canonical ordered list of the 6 temporal field keys, derived directly from `PROFILE_FIELDS`. */
export const TEMPORAL_KEYS = Object.freeze(Object.keys(PROFILE_FIELDS).filter((key) => Boolean(PROFILE_FIELDS[key]?.quadrant)));

// ── 2. Entity-Type & Field Routing Helpers ────────────────────────────────────

/**
 * Normalizes entity type: `"fractal"` -> `"fractal"`, everything else -> `"character"`.
 * @param {string} [type]
 * @returns {"character" | "fractal"}
 */
export function resolve_entity_type(type) {
  return type === "fractal" ? "fractal" : "character";
}

const compact_token = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/**
 * Resolves a flat key, label, or alias into a canonical temporal field key.
 * @param {string} field_name
 * @param {"character" | "fractal"} [entity_type="character"]
 * @returns {string | null}
 */
export function canonicalize_field_key(field_name, entity_type = "character") {
  if (!field_name || typeof field_name !== "string") return null;
  const compact = compact_token(field_name);
  if (!compact) return null;

  const types = resolve_entity_type(entity_type) === "fractal" ? ["fractal", "character"] : ["character"];
  for (const type of types) {
    for (const key of TEMPORAL_KEYS) {
      const leaf = PROFILE_FIELDS[key][type];
      const candidates = [key, leaf.label, ...(leaf.aliases || [])];
      if (candidates.some((candidate) => compact_token(candidate) === compact)) {
        return key;
      }
    }
  }
  return null;
}

/**
 * Returns the resolved field descriptor for a key/alias, or null if non-temporal.
 * @param {string} entity_type
 * @param {string} key
 */
export function atom_for(entity_type, key) {
  const type = resolve_entity_type(entity_type);
  const canonical_key = canonicalize_field_key(key, type);
  if (!canonical_key) return null;
  const entry = PROFILE_FIELDS[canonical_key];
  return { id: `${type}.${canonical_key}`, type, path: canonical_key, merge: entry.merge || "replace", ...entry[type] };
}

/**
 * Assembles the six Caretaker quadrant directives for an entity type.
 * @param {string} [entity_type="character"]
 * @returns {Record<string, string>}
 */
export function caretaker_brief(entity_type = "character") {
  const type = resolve_entity_type(entity_type);
  return Object.fromEntries(TEMPORAL_KEYS.map((key) => [key, PROFILE_FIELDS[key][type].directive]));
}

// ── 3. Profile Section Layout Model ──────────────────────────────────────────

function build_profile_sections(entity_type = "character") {
  const type = resolve_entity_type(entity_type);
  return ["eternal", "present", "future", "past"].map((quadrant) => ({
    id: quadrant,
    label: format_key_as_label(quadrant),
    fields: TEMPORAL_KEYS.filter((key) => PROFILE_FIELDS[key].quadrant === quadrant).map((key) => {
      const entry = PROFILE_FIELDS[key];
      const leaf = entry[type];
      return {
        key,
        label: leaf.label,
        column_label: entry.column || null,
        description: leaf.description || leaf.directive || "",
        directive: leaf.directive || "",
        is_physical: entry.column === "Physical",
      };
    }),
  }));
}

export const PROFILE_SECTIONS_BY_TYPE = Object.freeze({
  character: Object.freeze(build_profile_sections("character")),
  fractal: Object.freeze(build_profile_sections("fractal")),
});
