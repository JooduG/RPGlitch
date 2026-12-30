// src/definitions/entity-taxonomy.js
import { LENGTH_THRESHOLDS } from "@config";

export const TEMPORAL_FIELD_SYNTAX =
  "Format: comma-separated [KEY: value] brackets; optional | show / | hide and | w:1-10 flags; uppercase @HANDLE to reference entities.";

export const HANDLE = {
  label: "Entity Handle",
  min: LENGTH_THRESHOLDS.HANDLE_MIN,
  max: LENGTH_THRESHOLDS.HANDLE_MAX,
  pattern: /^[A-Z0-9](?:[A-Z0-9_-]*[A-Z0-9])?$/,
};

export const POV = {
  first: {
    label: "1st person",
    description:
      "Maintain strict first-person perspective ('I', 'me', 'my') anchored to your own sensory experience. Never speak, script, or dictate actions for anyone else.",
  },
  third: {
    label: "3rd person",
    description: "Maintain strict third-person perspective anchored to your own identity. Never speak, script, or dictate actions for anyone else.",
  },
};

// All 6 temporal fields in canonical order. Physical fields are the only
// ones sent to VISUALIZER; `past` reaches the prompt via memory retrieval.
export const FIELDS = {
  eternal_physical: {
    floor: LENGTH_THRESHOLDS.COMPACT,
    icon: "teardrop-infinity",
    character: {
      label: "Physical Appearance",
      block: "CHARACTERS",
      description:
        "Permanent biometrics (gender, age, ethnicity, build, face, eyes, hair, scars). Visible body details only; no clothing, equipment, or psychological traits.",
    },
    fractal: {
      label: "Environment",
      block: "REALITY",
      description:
        "Permanent geography (terrain, architecture, materials, landmarks, scale). Concrete visible landscape only; no transient weather, lighting, or lore.",
    },
  },

  eternal_non_physical: {
    floor: LENGTH_THRESHOLDS.EXPANSIVE,
    icon: "teardrop-infinity",
    character: {
      label: "Personality",
      block: "CHARACTERS",
      description: "Timeless core beliefs, cognitive drivers, behavioural invariants, vocal tone, and speech cadence. Lived traits over keyword dumps.",
    },
    fractal: {
      label: "Permanent Truths",
      block: "REALITY",
      description: "Enduring physics, governing laws, cultural taboos, and environmental constants. Grounded lore over keyword lists.",
    },
  },

  present_physical: {
    floor: LENGTH_THRESHOLDS.COMPACT,
    icon: "teardrop-down",
    character: {
      label: "Current Look",
      block: "CHARACTERS",
      description: "Immediate physical state (clothing, colors, expression, posture, injuries, held items). Visible temporary details only.",
    },
    fractal: {
      label: "Conditions",
      block: "SCENARIO",
      description:
        "Momentary visible conditions (lighting, active weather, fog, smoke, environmental ephemera). Perceivable from outside only; no mood, lore, or social state.",
    },
  },

  present_non_physical: {
    floor: LENGTH_THRESHOLDS.MEDIUM,
    icon: "teardrop-down",
    character: {
      label: "State of Mind",
      block: "CHARACTERS",
      description: "Immediate emotional pressure, active mental focus, and present behavioural drivers under current scene tensions.",
    },
    fractal: {
      label: "Current State",
      block: "SCENARIO",
      description:
        "Momentary invisible pressures (social unrest, active anomalies, ecosystem tension, immediate environmental strain). Forces and tensions only; visible conditions belong in Conditions.",
    },
  },

  future: {
    floor: LENGTH_THRESHOLDS.COMPACT,
    icon: "teardrop-right",
    character: {
      label: "Agenda",
      block: "TRAJECTORY",
      description: "Standing intent, impending choice, or building tension propelling this entity toward its next state change. No story scenes or dialogue.",
    },
    fractal: {
      label: "Trajectory",
      block: "TRAJECTORY",
      description: "Brewing cataclysms, impending ecological shifts, or converging anomalies driving the world toward its next epoch.",
    },
  },

  past: {
    floor: LENGTH_THRESHOLDS.MEDIUM,
    icon: "teardrop-left",
    merge: "append",
    character: {
      label: "Memories & Backstory",
      block: "HISTORY",
      description:
        "Settled cause-and-effect events, consequential emotional/relational shifts (event + why it mattered), secrets/knowledge boundaries, unresolved obligations, and before-and-after transitions. Specific over vague; exclude filler banter or minor gestures.",
    },
    fractal: {
      label: "History",
      block: "HISTORY",
      description:
        "Settled cataclysms, founding myths, defining epochs, and consequential world transitions with cause-and-effect outcomes. Specific over vague; exclude transient weather or temporary conditions.",
    },
  },
};

export const FIELD_KEYS = Object.keys(FIELDS);
