/**
 * @file src/data/db.test.js
 * Unit tests for Dexie premade seeding and entity CRUD.
 */

import { PREMADES } from "@definitions";
import { beforeEach, describe, expect, it } from "vitest";
import { db, reset_database } from "./db.js";
import { entities, seed_premades } from "./entity-repository.js";

describe("seed_premades & entity-repository", () => {
  beforeEach(async () => {
    await Promise.all([db.entities.clear(), db.stories.clear(), db.simulation_log.clear()]);
  });

  it("seeds starter entities idempotently under concurrent calls", async () => {
    await Promise.all([seed_premades(), seed_premades()]);

    const stored = await db.entities.toArray();
    expect(stored).toHaveLength(PREMADES.length);
  });

  it("preserves user DB edits (including pov) on existing premades across subsequent boots", async () => {
    await seed_premades();
    await entities.update("orion", { pov: "3rd_person", signature_color: "Electric Cyan" });

    await seed_premades();

    const orion = await entities.get("orion");
    expect(orion?.pov).toBe("3rd_person");
    expect(orion?.signature_color).toBe("Electric Cyan");
  });

  it("resets all database tables cleanly on reset_database", async () => {
    await seed_premades();
    await db.stories.add({ title: "To Delete", round: 1 });
    expect(await db.entities.count()).toBeGreaterThan(0);
    expect(await db.stories.count()).toBeGreaterThan(0);

    await reset_database();
    expect(await db.entities.count()).toBe(0);
    expect(await db.stories.count()).toBe(0);
  });
});

describe("normalize_entity & apply_profile_to_entity flat temporal symmetry", () => {
  it("trims whitespace, normalizes @TARGET tokens, and drops non-string values across all 6 TEMPORAL_KEYS", async () => {
    const { normalize_entity, apply_profile_to_entity } = await import("./records.js");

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

    apply_profile_to_entity(normalized, { memories: "[EVENT: won]", agenda: "[GOAL: escape]" });
    expect(normalized.past).toBe("Survived the breach [EVENT: won]");
    expect(normalized.future).toBe("[GOAL: escape]");
  });
});
