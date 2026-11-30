/**
 * src/definitions/profile-taxonomy.test.js
 * Unit tests for flat PROFILE_FIELDS taxonomy, TEMPORAL_KEYS, TEMPORAL_FIELD_SYNTAX, and resolve_entity_type.
 */

import { describe, expect, it } from "vitest";
import { PROFILE_FIELDS, TEMPORAL_FIELD_SYNTAX, TEMPORAL_KEYS, resolve_entity_type } from "./profile-taxonomy.js";

describe("profile-taxonomy.js", () => {
  it("exports flat PROFILE_FIELDS, TEMPORAL_KEYS, and TEMPORAL_FIELD_SYNTAX", () => {
    expect(PROFILE_FIELDS.id).toBeDefined();
    expect(PROFILE_FIELDS.name).toBeDefined();
    expect(PROFILE_FIELDS.description).toBeDefined();
    expect(PROFILE_FIELDS.pov).toBeDefined();
    expect(TEMPORAL_KEYS).toEqual(["eternal_physical", "eternal_non_physical", "present_physical", "present_non_physical", "future", "past"]);
    expect(TEMPORAL_FIELD_SYNTAX).toContain("[KEY: value]");
    expect(TEMPORAL_FIELD_SYNTAX).toContain("{Option A|Option B}");

    for (const key of TEMPORAL_KEYS) {
      const entry = PROFILE_FIELDS[key];
      expect(entry.quadrant).toBeTruthy();
      for (const type of ["character", "fractal"]) {
        expect(entry[type]?.label).toBeTruthy();
        expect(entry[type]?.description).toBeTruthy();
        expect(entry[type]?.directive).toBeUndefined();
      }
    }

    expect(PROFILE_FIELDS.past.merge).toBe("append");
    expect(PROFILE_FIELDS.eternal_non_physical.merge).toBeUndefined();
  });

  it("normalizes entity type via resolve_entity_type", () => {
    expect(resolve_entity_type("user")).toBe("character");
    expect(resolve_entity_type("character")).toBe("character");
    expect(resolve_entity_type("fractal")).toBe("fractal");
    expect(resolve_entity_type()).toBe("character");
  });
});
