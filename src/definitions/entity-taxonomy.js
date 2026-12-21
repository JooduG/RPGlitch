/**
 * src/definitions/entity-taxonomy.js
 * 📋 ENTITY TAXONOMY - Single Source of Truth for Entity Fields.
 *
 * Defines the canonical flat schema for all character and fractal fields:
 * - `ENTITY_TAXONOMY`: Single flat table for identity metadata + 6 temporal fields
 * - `TEMPORAL_KEYS`: Derived frozen list of the 6 temporal field keys
 * - `TEMPORAL_FIELD_SYNTAX`: Universal syntax rules shared by UI & Caretaker prompt
 */

import { LENGTH_THRESHOLDS } from "@config";

// ── 1. Canonical Flat Field Taxonomy ──────────────────────────────────────────

/** Universal syntax rules shared by all 6 temporal fields (UI placeholders/tooltips + Caretaker prompt). */
export const TEMPORAL_FIELD_SYNTAX =
  "Format: comma-separated [KEY: value] brackets; optional | show / | hide and | w:1-10 flags; uppercase @HANDLE to reference entities.";

export const ENTITY_TAXONOMY = Object.freeze({
  id: Object.freeze({
    label: "Entity Handle",
    description: `Unique @HANDLE (${LENGTH_THRESHOLDS.HANDLE_MIN}–${LENGTH_THRESHOLDS.HANDLE_MAX} chars: A–Z, 0–9, _ or -; must start & end with A–Z or 0–9).`,
    min_length: LENGTH_THRESHOLDS.HANDLE_MIN,
    max_length: LENGTH_THRESHOLDS.HANDLE_MAX,
    pattern: new RegExp(`^[A-Z0-9][A-Z0-9_-]{0,${LENGTH_THRESHOLDS.HANDLE_MAX - LENGTH_THRESHOLDS.HANDLE_MIN}}[A-Z0-9]$`),
  }),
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
      description:
        "Settled cause-and-effect events, consequential emotional/relational shifts (event + why it mattered), secrets/knowledge boundaries, unresolved obligations, and before-and-after transitions. Specific over vague; exclude filler banter or minor gestures.",
    },
    fractal: {
      label: "History",
      description:
        "Settled cataclysms, founding myths, defining epochs, and consequential world transitions with cause-and-effect outcomes. Specific over vague; exclude transient weather or temporary conditions.",
    },
  },
});

/** Canonical ordered list of the 6 temporal field keys, derived directly from `ENTITY_TAXONOMY`. */
export const TEMPORAL_KEYS = Object.freeze(Object.keys(ENTITY_TAXONOMY).filter((key) => Boolean(ENTITY_TAXONOMY[key]?.temporal_quadrant)));

/** Icon names mapped by temporal quadrant (`eternal`, `present`, `future`, `past`). */
export const QUADRANT_ICONS = Object.freeze(
  Object.assign(Object.create(null), { eternal: "teardrop-infinity", present: "teardrop-down", future: "teardrop-right", past: "teardrop-left" }),
);

/**
 * Universal atomic-clearing tokens - emitting `[KEY: one of these]` deletes KEY
 * from the present-state dictionary (e.g. `[HELD: none]`, `[INJURY: healed]`,
 * `[STATUS: normal]`, `[SECRET: cleared]`).
 * @type {ReadonlySet<string>}
 */
export const CLEAR_TOKENS = Object.freeze(new Set(["none", "bare", "naked", "off", "removed", "disrobed", "healed", "cleared", "normal"]));

/**
 * Keys that must NEVER reach an image-generation prompt (private state or physical inventory).
 * @type {ReadonlySet<string>}
 */
export const VISUAL_EXCLUDED_KEYS = Object.freeze(new Set(["INVENTORY", "STASH", "SECRET", "PLAN", "STATUS"]));

/**
 * Canonical clothing tag keys for the `[CLOTHING: <clear>]` atomic purge inside delta merges.
 * @type {ReadonlyArray<string>}
 */
export const CLOTHING_KEYS = Object.freeze([
  "SHIRT",
  "PANTS",
  "SUIT",
  "JACKET",
  "DRESS",
  "SKIRT",
  "COAT",
  "SHOES",
  "BOOTS",
  "GLOVES",
  "HAT",
  "ARMOR",
  "ROBE",
  "ROBES",
  "APPAREL",
  "UNDERWEAR",
  "OUTFIT",
  "CLOTHING",
  "CLOAK",
  "BOTTOMS",
  "TOPS",
  "ACCESSORIES",
  "HARNESS",
  "SCRUBS",
  "HARDWARE",
  "EQUIPMENT",
  "GEAR",
]);
