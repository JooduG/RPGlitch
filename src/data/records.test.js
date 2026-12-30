import { describe, expect, it } from "vitest";
import { HANDLE } from "@definitions";
import { apply_profile_to_entity, create_entity, normalize_entity } from "./records.js";

const UUID_PATTERN = /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/;

describe("normalize_entity id (F65: UUID backend id, handle is the editable slug)", () => {
  it("passes valid UUIDs through (uppercased)", () => {
    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    expect(normalize_entity({ id: uuid }).id).toBe(uuid.toUpperCase());
    expect(normalize_entity({ id: uuid.toUpperCase() }).id).toBe(uuid.toUpperCase());
  });

  it("preserves deterministic premade-<handle> ids without uppercasing or replacing with a UUID", () => {
    const entity = normalize_entity({ id: "premade-orion", handle: "ORION" });
    expect(entity.id).toBe("premade-orion");
    expect(entity.handle).toBe("ORION");
  });

  it("mints a fresh UUID for legacy slug ids and keeps the slug as handle", () => {
    const first = normalize_entity({ id: "GLITCH" });
    expect(first.id).toMatch(UUID_PATTERN);
    expect(first.handle).toBe("GLITCH");

    const second = normalize_entity({ id: "GLITCH" });
    expect(second.id).toMatch(UUID_PATTERN);
    expect(second.id).not.toBe(first.id);
  });

  it("derives handles from raw ids and names via sanitize_entity_id", () => {
    expect(normalize_entity({ name: "Lord Silvers" }).handle).toBe("LORD_SILVERS");
    expect(create_entity("character", { id: "my hero!!" }).handle).toBe("MY_HERO");
  });

  it("replaces placeholder NEW_CHARACTER / NEW_FRACTAL handles when a real name is present", () => {
    expect(normalize_entity({ handle: "NEW_CHARACTER", name: "Elias Vance" }).handle).toBe("ELIAS_VANCE");
    expect(normalize_entity({ handle: "NEW_FRACTAL", name: "Rain Building" }).handle).toBe("RAIN_BUILDING");
    expect(normalize_entity({ handle: "NEW_CHARACTER", name: "New Character" }).handle).toBe("NEW_CHARACTER");
  });

  it("falls back to ENTITY when neither id nor name yields a slug", () => {
    expect(normalize_entity({ id: "!!!", name: "!!!" }).handle).toBe("ENTITY");
  });

  it("minted ids satisfy the taxonomy pattern and length bounds", () => {
    for (const bad of [undefined, "", "   ", "A", "!!!", "A".repeat(35) + "_EXTRA"]) {
      const id = normalize_entity({ id: bad }).id;
      expect(id).toMatch(UUID_PATTERN);
      expect(HANDLE.pattern.test(id)).toBe(true);
      expect(id.length).toBeGreaterThanOrEqual(HANDLE.min);
      expect(id.length).toBeLessThanOrEqual(HANDLE.max);
    }
  });

  it("rejects 1-character handles below HANDLE.min", () => {
    expect(normalize_entity({ handle: "A", name: "!!!" }).handle).toBe("ENTITY");
    expect(normalize_entity({ handle: "A", name: "Alpha" }).handle).toBe("ALPHA");
  });
});

describe("normalize_entity & apply_profile_to_entity flat temporal symmetry", () => {
  it("trims whitespace, normalizes @TARGET tokens, and drops non-string values across all 6 FIELD_KEYS", () => {
    const normalized = normalize_entity({
      eternal_physical: "  [EYES: cyan]  ",
      eternal_non_physical: "Loyal to @orion\n",
      present_physical: "\t[POSE: crouched]",
      present_non_physical: "Watching @glitch",
      past: "Survived the breach",
      future: "Find the ledger",
    });
    expect(normalized.eternal_physical).toBe("[EYES: cyan]");
    expect(normalized.eternal_non_physical).toBe("Loyal to @orion");
    expect(normalized.present_physical).toBe("[POSE: crouched]");
    expect(normalized.present_non_physical).toBe("Watching @glitch");
    expect(normalized.past).toBe("Survived the breach");
    expect(normalized.future).toBe("Find the ledger");

    const legacy_arrays = normalize_entity({ past: ["old memory"], future: ["old agenda"] });
    expect(legacy_arrays.past).toBe("");
    expect(legacy_arrays.future).toBe("");

    apply_profile_to_entity(normalized, { past: "[EVENT: won]", future: "[GOAL: escape]" });
    expect(normalized.past).toBe("Survived the breach [EVENT: won]");
    expect(normalized.future).toBe("[GOAL: escape]");
  });

  it("ignores extractor output that would corrupt the record shape", () => {
    const entity = normalize_entity({ name: "Kai", tags: ["a"] });
    const modifiers_before = structuredClone(entity.modifiers);

    apply_profile_to_entity(entity, { modifiers: "corrupted", tags: "not-an-array", evil_injected: "payload", summary: "A wanderer", pov: "first" });

    expect(entity.modifiers).toEqual(modifiers_before);
    expect(entity.tags).toEqual(["a"]);
    expect(entity.evil_injected).toBeUndefined();
    expect(entity.summary).toBe("A wanderer");
    expect(entity.pov).toBe("first");

    apply_profile_to_entity(entity, { tags: [" b ", "", "c"] });
    expect(entity.tags).toEqual(["b", "c"]);
  });
});

describe("normalize_entity modifiers normalization", () => {
  it("initializes missing modifiers with safe defaults and coerces seed 0 or undefined to null", () => {
    expect(normalize_entity({}).modifiers).toEqual({ prompt: "", flipped: false, profile_picture_seed: null, last_generated_seed: null });
    expect(normalize_entity({ modifiers: { profile_picture_seed: 0 } }).modifiers.profile_picture_seed).toBeNull();
    expect(normalize_entity({ modifiers: { profile_picture_seed: undefined } }).modifiers.profile_picture_seed).toBeNull();
    expect(normalize_entity({ modifiers: { profile_picture_seed: 42 } }).modifiers.profile_picture_seed).toBe(42);
  });
});
