/**
 * src/definitions/profile-taxonomy.test.js
 * Unit tests for flat PROFILE_FIELDS taxonomy, TEMPORAL_KEYS, PROFILE_SECTIONS_BY_TYPE, and routing helpers.
 */

import { describe, expect, it } from "vitest";
import {
  PROFILE_FIELDS,
  PROFILE_SECTIONS_BY_TYPE,
  TEMPORAL_KEYS,
  atom_for,
  canonicalize_field_key,
  caretaker_brief,
  resolve_entity_type,
} from "./profile-taxonomy.js";

describe("profile-taxonomy.js", () => {
  it("exports flat PROFILE_FIELDS and derived TEMPORAL_KEYS", () => {
    expect(PROFILE_FIELDS.id).toBeDefined();
    expect(PROFILE_FIELDS.name).toBeDefined();
    expect(PROFILE_FIELDS.description).toBeDefined();
    expect(PROFILE_FIELDS.pov).toBeDefined();
    expect(TEMPORAL_KEYS).toEqual(["eternal_physical", "eternal_non_physical", "present_physical", "present_non_physical", "future", "past"]);
    for (const key of TEMPORAL_KEYS) {
      expect(PROFILE_FIELDS[key].character).toBeDefined();
      expect(PROFILE_FIELDS[key].fractal).toBeDefined();
    }
  });

  it("builds distinct section models in PROFILE_SECTIONS_BY_TYPE for character and fractal types", () => {
    const character_sections = PROFILE_SECTIONS_BY_TYPE.character;
    const fractal_sections = PROFILE_SECTIONS_BY_TYPE.fractal;

    expect(character_sections).toHaveLength(4);
    expect(fractal_sections).toHaveLength(4);

    expect(character_sections[0].fields[0].key).toBe("eternal_physical");
    expect(character_sections[0].fields[0].label).toBe("Physical Appearance");
    expect(fractal_sections[0].fields[0].key).toBe("eternal_physical");
    expect(fractal_sections[0].fields[0].label).toBe("Environment");
  });

  it("routes aliases, labels, merge semantics, and Caretaker briefs", () => {
    expect(resolve_entity_type("user")).toBe("character");
    expect(resolve_entity_type("fractal")).toBe("fractal");

    expect(canonicalize_field_key("appearance", "character")).toBe("eternal_physical");
    expect(canonicalize_field_key("Permanent Truths", "fractal")).toBe("eternal_non_physical");
    expect(canonicalize_field_key("memories", "character")).toBe("past");

    expect(atom_for("character", "past")?.merge).toBe("append");
    expect(atom_for("character", "personality")?.merge).toBe("replace");
    expect(caretaker_brief("fractal").future).toContain("environmental trajectory");
  });
});
