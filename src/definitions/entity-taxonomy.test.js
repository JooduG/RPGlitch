/**
 * src/definitions/entity-taxonomy.test.js
 * Unit tests for flat ENTITY_TAXONOMY taxonomy, TEMPORAL_KEYS, TEMPORAL_FIELD_SYNTAX, and resolve_entity_type.
 */

import { describe, expect, it } from "vitest";
import { ENTITY_TAXONOMY, TEMPORAL_FIELD_SYNTAX, TEMPORAL_KEYS, resolve_entity_type } from "./entity-taxonomy.js";

describe("entity-taxonomy.js", () => {
  it("exports flat ENTITY_TAXONOMY, TEMPORAL_KEYS, and TEMPORAL_FIELD_SYNTAX", () => {
    expect(ENTITY_TAXONOMY.id.max_length).toBe(36);
    expect(ENTITY_TAXONOMY.id.is_valid("ORION")).toBe(true);
    expect(ENTITY_TAXONOMY.id.is_valid("orion")).toBe(false);
    expect(ENTITY_TAXONOMY.id.is_valid("USER")).toBe(false);
    expect(ENTITY_TAXONOMY.id.is_valid("AI")).toBe(false);
    expect(ENTITY_TAXONOMY.id.is_valid("ORION_")).toBe(false);
    expect(ENTITY_TAXONOMY.id.sanitize(" a@b! ")).toBe("AB");
    expect(ENTITY_TAXONOMY.id.sanitize("orion_")).toBe("ORION");
    expect(ENTITY_TAXONOMY.id.sanitize("orion_", { trim_trailing: false })).toBe("ORION_");
    expect(ENTITY_TAXONOMY.name).toBeDefined();
    expect(ENTITY_TAXONOMY.summary).toBeDefined();
    expect(ENTITY_TAXONOMY.pov.first?.description).toBeTruthy();
    expect(ENTITY_TAXONOMY.pov.third?.description).toBeTruthy();
    expect(TEMPORAL_KEYS).toEqual(["eternal_physical", "eternal_non_physical", "present_physical", "present_non_physical", "future", "past"]);
    expect(TEMPORAL_FIELD_SYNTAX).toContain("[KEY: value]");
    expect(TEMPORAL_FIELD_SYNTAX).toContain("{Option A|Option B}");

    let total_floor = 0;
    for (const key of TEMPORAL_KEYS) {
      const entry = ENTITY_TAXONOMY[key];
      expect(entry.temporal_quadrant).toBeTruthy();
      expect(entry.floor).toBeGreaterThan(0);
      total_floor += entry.floor;
      for (const type of ["character", "fractal"]) {
        expect(entry[type]?.label).toBeTruthy();
        expect(entry[type]?.description).toBeTruthy();
      }
    }

    expect(total_floor).toBe(1700);
    expect(ENTITY_TAXONOMY.eternal_physical.substance).toBe("Physical");
    expect(ENTITY_TAXONOMY.eternal_non_physical.substance).toBe("Non-Physical");
    expect(ENTITY_TAXONOMY.future.substance).toBeUndefined();
    expect(ENTITY_TAXONOMY.past.substance).toBeUndefined();
    expect(ENTITY_TAXONOMY.past.merge).toBe("append");
    expect(ENTITY_TAXONOMY.eternal_non_physical.merge).toBeUndefined();
  });

  it("normalizes entity type via resolve_entity_type", () => {
    expect(resolve_entity_type("user")).toBe("character");
    expect(resolve_entity_type("character")).toBe("character");
    expect(resolve_entity_type("fractal")).toBe("fractal");
    expect(resolve_entity_type()).toBe("character");
  });
});
