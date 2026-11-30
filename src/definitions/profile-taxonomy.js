/**
 * src/definitions/profile-taxonomy.js
 * 📋 PROFILE TAXONOMY - Single Source of Truth for Entity Fields.
 *
 * Defines the canonical flat schema for all character and fractal fields:
 * - `PROFILE_FIELDS`: Single flat table for identity metadata + 6 temporal fields
 * - `TEMPORAL_KEYS`: Derived frozen list of the 6 temporal field keys
 * - `TEMPORAL_FIELD_SYNTAX`: Universal syntax rules shared by UI & Caretaker prompt
 * - `resolve_entity_type`: Normalizes entity type (`"fractal"` vs `"character"`)
 */

// ── 1. Canonical Flat Field Taxonomy ──────────────────────────────────────────

/** Universal syntax rules shared by all 6 temporal fields (UI placeholders/tooltips + Caretaker prompt). */
export const TEMPORAL_FIELD_SYNTAX =
  "Format: comma-separated [KEY: value] brackets; optional | show / | hide and | w:1-10 flags; {Option A|Option B} for dynamic variants; uppercase @ID to reference entities.";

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
      description:
        "Permanent biometrics (gender, age, ethnicity, build, face, eyes, hair, scars). Visible body details only; no clothing, equipment, or psychological traits.",
    }),
    fractal: Object.freeze({
      label: "Environment",
      description:
        "Permanent geography (terrain, architecture, materials, landmarks, scale). Concrete visible landscape only; no transient weather, lighting, or lore.",
    }),
  }),

  eternal_non_physical: Object.freeze({
    quadrant: "eternal",
    column: "Non-Physical",
    character: Object.freeze({
      label: "Personality",
      description: "Timeless core beliefs, cognitive drivers, behavioural invariants, vocal tone, and speech cadence. Lived traits over keyword dumps.",
    }),
    fractal: Object.freeze({
      label: "Permanent Truths",
      description: "Enduring physics, governing laws, cultural taboos, and environmental constants. Grounded lore over keyword lists.",
    }),
  }),

  present_physical: Object.freeze({
    quadrant: "present",
    column: "Physical",
    character: Object.freeze({
      label: "Current Look",
      description: "Immediate physical state (clothing, colors, expression, posture, injuries, held items). Visible temporary details only.",
    }),
    fractal: Object.freeze({
      label: "Atmosphere",
      description: "Momentary sensory conditions (lighting, active weather, ambient sounds, environmental ephemera).",
    }),
  }),

  present_non_physical: Object.freeze({
    quadrant: "present",
    column: "Non-Physical",
    character: Object.freeze({
      label: "State of Mind",
      description: "Immediate emotional pressure, active mental focus, and present behavioural drivers under current scene tensions.",
    }),
    fractal: Object.freeze({
      label: "Current State",
      description: "Momentary ecosystem shifts, active anomalies, social unrest, and immediate environmental pressures.",
    }),
  }),

  future: Object.freeze({
    quadrant: "future",
    character: Object.freeze({
      label: "Agenda",
      description: "Standing intent, impending choice, or building tension propelling this entity toward its next state change. No story scenes or dialogue.",
    }),
    fractal: Object.freeze({
      label: "Trajectory",
      description: "Brewing cataclysms, impending ecological shifts, or converging anomalies driving the world toward its next epoch.",
    }),
  }),

  past: Object.freeze({
    quadrant: "past",
    merge: "append",
    character: Object.freeze({
      label: "Memories & Backstory",
      description: "Settled historical facts, canon precedents, and emotional anchors. Specific over vague; exclude transient moods or immediate dialogue.",
    }),
    fractal: Object.freeze({
      label: "History",
      description: "Settled cataclysms, founding myths, and defining epochs. Specific over vague; exclude active weather or temporary conditions.",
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
