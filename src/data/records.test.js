import { describe, expect, it } from "vitest";
import { ENTITY_TAXONOMY } from "@definitions";
import { create_entity, normalize_entity } from "./records.js";

describe("normalize_entity_id via normalize_entity / create_entity", () => {
  it("preserves valid uppercase slugs and UUIDs", () => {
    expect(normalize_entity({ id: "GLITCH" }).id).toBe("GLITCH");
    expect(normalize_entity({ id: "NOVA_CITY" }).id).toBe("NOVA_CITY");
    const uuid = "550E8400-E29B-41D4-A716-446655440000";
    expect(normalize_entity({ id: uuid }).id).toBe(uuid);
  });

  it("sanitizes lowercase, spaces, and punctuation into canonical slugs", () => {
    expect(normalize_entity({ id: "Lord Silvers" }).id).toBe("LORD_SILVERS");
    expect(normalize_entity({ id: "  glitch-7! " }).id).toBe("GLITCH-7");
    expect(create_entity("character", { id: "my hero!!" }).id).toBe("MY_HERO");
  });

  it("truncates overlong IDs cleanly without trailing separators", () => {
    const long_id = "A".repeat(35) + "_EXTRA";
    const result = normalize_entity({ id: long_id }).id;
    expect(result.length).toBeLessThanOrEqual(ENTITY_TAXONOMY.id.max_length);
    expect(result).toBe("A".repeat(35));
    expect(ENTITY_TAXONOMY.id.pattern.test(result)).toBe(true);
  });

  it("falls back to a valid uppercase UUID for empty, 1-char, or symbol-only IDs", () => {
    for (const bad of [undefined, "", "   ", "A", "!!!"]) {
      const id = normalize_entity({ id: bad }).id;
      expect(ENTITY_TAXONOMY.id.pattern.test(id)).toBe(true);
      expect(id.length).toBeGreaterThanOrEqual(ENTITY_TAXONOMY.id.min_length);
    }
  });
});
