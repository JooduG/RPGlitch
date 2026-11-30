/**
 * src/definitions/entity-taxonomy.js
 * 📋 ENTITY TAXONOMY - Single Source of Truth for Entity Fields.
 *
 * Defines the canonical flat schema for all character and fractal fields:
 * - `ENTITY_TAXONOMY`: Single flat table for identity metadata + 6 temporal fields
 * - `TEMPORAL_KEYS`: Derived frozen list of the 6 temporal field keys
 * - `TEMPORAL_FIELD_SYNTAX`: Universal syntax rules shared by UI & Caretaker prompt
 * - `resolve_entity_type`: Normalizes entity type (`"fractal"` vs `"character"`)
 */

import { LENGTH_THRESHOLDS } from "@config";
import { ENTITY_ID_MAX_LENGTH, ENTITY_ID_MIN_LENGTH, ENTITY_ID_PATTERN, is_reserved_macro_token, sanitize_entity_id } from "@utils";

function deep_freeze(value) {
  if (!value || typeof value !== "object" || value instanceof RegExp) return value;
  for (const child of Object.values(value)) {
    deep_freeze(child);
  }
  return Object.freeze(value);
}

// ── 1. Canonical Flat Field Taxonomy ──────────────────────────────────────────

/** Universal syntax rules shared by all 6 temporal fields (UI placeholders/tooltips + Caretaker prompt). */
export const TEMPORAL_FIELD_SYNTAX =
  "Format: comma-separated [KEY: value] brackets; optional | show / | hide and | w:1-10 flags; {Option A|Option B} for dynamic variants; uppercase @ID to reference entities.";

export const ENTITY_TAXONOMY = deep_freeze({
  id: {
    label: "Entity Handle",
    description: `Unique @ID (${ENTITY_ID_MIN_LENGTH}–${ENTITY_ID_MAX_LENGTH} chars: A–Z, 0–9, _ or -; must start & end with A–Z or 0–9).`,
    min_length: ENTITY_ID_MIN_LENGTH,
    max_length: ENTITY_ID_MAX_LENGTH,
    pattern: ENTITY_ID_PATTERN,
    sanitize: (raw, options) => sanitize_entity_id(raw, options),
    is_valid: (value) => ENTITY_ID_PATTERN.test(String(value ?? "")) && !is_reserved_macro_token(value),
  },
  name: { label: "Name", description: "Entity name string" },
  summary: { label: "Summary", description: "HUMAN EYES ONLY: internal notes / OOC summary (never used in simulation)" },
  pov: {
    label: "Point of View",
    first: {
      label: "1st person",
      description:
        "Maintain strict first-person perspective ('I', 'me', 'my') anchored to your own sensory experience. Never speak, script, or dictate actions for anyone else.",
    },
    third: {
      label: "3rd person",
      description: "Maintain strict third-person perspective anchored to your own identity. Never speak, script, or dictate actions for anyone else.",
    },
  },

  eternal_physical: {
    temporal_quadrant: "eternal",
    substance: "Physical",
    floor: LENGTH_THRESHOLDS.COMPACT,
    character: {
      label: "Physical Appearance",
      description:
        "Permanent biometrics (gender, age, ethnicity, build, face, eyes, hair, scars). Visible body details only; no clothing, equipment, or psychological traits.",
    },
    fractal: {
      label: "Environment",
      description:
        "Permanent geography (terrain, architecture, materials, landmarks, scale). Concrete visible landscape only; no transient weather, lighting, or lore.",
    },
  },

  eternal_non_physical: {
    temporal_quadrant: "eternal",
    substance: "Non-Physical",
    floor: LENGTH_THRESHOLDS.EXPANSIVE,
    character: {
      label: "Personality",
      description: "Timeless core beliefs, cognitive drivers, behavioural invariants, vocal tone, and speech cadence. Lived traits over keyword dumps.",
    },
    fractal: {
      label: "Permanent Truths",
      description: "Enduring physics, governing laws, cultural taboos, and environmental constants. Grounded lore over keyword lists.",
    },
  },

  present_physical: {
    temporal_quadrant: "present",
    substance: "Physical",
    floor: LENGTH_THRESHOLDS.COMPACT,
    character: {
      label: "Current Look",
      description: "Immediate physical state (clothing, colors, expression, posture, injuries, held items). Visible temporary details only.",
    },
    fractal: { label: "Atmosphere", description: "Momentary sensory conditions (lighting, active weather, ambient sounds, environmental ephemera)." },
  },

  present_non_physical: {
    temporal_quadrant: "present",
    substance: "Non-Physical",
    floor: LENGTH_THRESHOLDS.MEDIUM,
    character: {
      label: "State of Mind",
      description: "Immediate emotional pressure, active mental focus, and present behavioural drivers under current scene tensions.",
    },
    fractal: { label: "Current State", description: "Momentary ecosystem shifts, active anomalies, social unrest, and immediate environmental pressures." },
  },

  future: {
    temporal_quadrant: "future",
    floor: LENGTH_THRESHOLDS.COMPACT,
    character: {
      label: "Agenda",
      description: "Standing intent, impending choice, or building tension propelling this entity toward its next state change. No story scenes or dialogue.",
    },
    fractal: {
      label: "Trajectory",
      description: "Brewing cataclysms, impending ecological shifts, or converging anomalies driving the world toward its next epoch.",
    },
  },

  past: {
    temporal_quadrant: "past",
    floor: LENGTH_THRESHOLDS.MEDIUM,
    merge: "append",
    character: {
      label: "Memories & Backstory",
      description: "Settled historical facts, canon precedents, and emotional anchors. Specific over vague; exclude transient moods or immediate dialogue.",
    },
    fractal: {
      label: "History",
      description: "Settled cataclysms, founding myths, and defining epochs. Specific over vague; exclude active weather or temporary conditions.",
    },
  },
});

/** Canonical ordered list of the 6 temporal field keys, derived directly from `ENTITY_TAXONOMY`. */
export const TEMPORAL_KEYS = Object.freeze(Object.keys(ENTITY_TAXONOMY).filter((key) => Boolean(ENTITY_TAXONOMY[key]?.temporal_quadrant)));

// ── 2. Entity-Type & Field Routing Helpers ────────────────────────────────────

/**
 * Normalizes entity type: `"fractal"` -> `"fractal"`, everything else -> `"character"`.
 * @param {string} [type]
 * @returns {"character" | "fractal"}
 */
export function resolve_entity_type(type) {
  return type === "fractal" ? "fractal" : "character";
}
