/**
 * @file src/data/db.test.js
 * Unit tests for Dexie premade seeding and entity CRUD (v4: UUID ids + handles).
 */

import { PREMADES } from "@definitions";
import { beforeEach, describe, expect, it } from "vitest";
import { db, reset_database } from "./db.js";
import { entities, seed_premades } from "./entity-repository.js";

async function clear_user_tables() {
  await Promise.all([db.entities.clear(), db.stories.clear(), db.simulation_log.clear(), db.kv_settings.clear()]);
}

describe("seed_premades & entity-repository (v4)", () => {
  beforeEach(async () => {
    await clear_user_tables();
  });

  it("seeds starter entities idempotently under concurrent calls", async () => {
    await Promise.all([seed_premades(), seed_premades()]);

    const stored = await db.entities.toArray();
    expect(stored).toHaveLength(PREMADES.length);
  });

  it("seeds premades with UUID backend ids and editable handles", async () => {
    await seed_premades();

    const all = await entities.list();
    const orion = all.find((e) => e.handle === "ORION");
    expect(orion).toBeDefined();
    expect(orion.id).toMatch(/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/);
  });

  it("preserves user DB edits (including pov) on existing premades across subsequent boots", async () => {
    await seed_premades();
    const orion = (await entities.list()).find((e) => e.handle === "ORION");
    await entities.update(orion.id, { pov: "third", signature_color: "Teal" });

    await seed_premades();

    const again = await entities.get(orion.id);
    expect(again?.pov).toBe("third");
    expect(again?.signature_color).toBe("Teal");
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
