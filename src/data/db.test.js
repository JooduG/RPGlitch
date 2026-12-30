/**
 * @file src/data/db.test.js
 * Unit tests for Dexie premade seeding and entity CRUD (v4: UUID ids + handles).
 */

import { PREMADES } from "@definitions";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clear_round_checkpoint,
  clear_story_vectors,
  db,
  heal_canonical_story_ids,
  load_round_checkpoint,
  load_story_vectors,
  prune_legacy_vectors,
  reset_database,
  save_round_checkpoint,
  upsert_story_vectors,
} from "./db.js";
import { entities, seed_premades } from "./entity-repository.js";
import { normalize_entity } from "./records.js";

async function clear_user_tables() {
  await Promise.all([db.entities.clear(), db.stories.clear(), db.simulation_log.clear(), db.kv_settings.clear(), db.memory_vectors.clear()]);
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

  it("seeds all 10 premades with deterministic ids and re-seeding inserts no duplicates", async () => {
    await seed_premades();

    const all = await entities.list();
    expect(all).toHaveLength(10);
    expect(all).toHaveLength(PREMADES.length);
    for (const entity of all) {
      expect(entity.id).toBe(`premade-${entity.handle.toLowerCase()}`);
    }
    const orion = all.find((e) => e.handle === "ORION");
    expect(orion).toBeDefined();
    expect(orion.id).toBe("premade-orion");

    const first_ids = all.map((e) => e.id).sort();

    await seed_premades();

    const after_reseed = await entities.list();
    expect(after_reseed).toHaveLength(10);
    expect(after_reseed.map((e) => e.id).sort()).toEqual(first_ids);
  });

  it("preserves user DB edits (including pov) on existing premades across subsequent boots", async () => {
    await seed_premades();
    const orion = (await entities.list()).find((e) => e.handle === "ORION");
    await entities.update(orion.id, { pov: "third", signature_color: "teal" });

    await seed_premades();

    const again = await entities.get(orion.id);
    expect(again?.pov).toBe("third");
    expect(again?.signature_color).toBe("teal");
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

  it("heals legacy string story_id refs to canonical numbers, exactly once", async () => {
    const story_id = await db.stories.add({ title: "T", round: 0, created_at: 1, updated_at: 1 });
    await db.simulation_log.add({ story_id: String(story_id), role: "ai", type: "text", text: "x", character_name: "G", meta: {}, created_at: 1 });
    await db.memory_vectors.put({
      memory_id: "m1",
      story_id: String(story_id),
      model_key: "k",
      text_hash: 1,
      scale: 1,
      vec_i8: new Int8Array(0),
      updated_at: 1,
    });

    expect(await heal_canonical_story_ids()).toBe(2);

    const rows = await db.simulation_log.toArray();
    expect(rows).toHaveLength(1);
    expect(typeof rows[0].story_id).toBe("number");
    const vecs = await db.memory_vectors.toArray();
    expect(vecs).toHaveLength(1);
    expect(typeof vecs[0].story_id).toBe("number");

    expect(await heal_canonical_story_ids()).toBe(0);
  });

  it("upserts, loads, and clears Int8 memory vectors per story", async () => {
    await upsert_story_vectors([
      {
        memory_id: "MEM1",
        story_id: "s1",
        model_key: "Supabase/gte-small:q8:384",
        text_hash: 123,
        scale: 0.01,
        vec_i8: new Int8Array([10, -20]),
        updated_at: 1,
      },
    ]);

    const loaded = await load_story_vectors("s1", "Supabase/gte-small:q8:384");
    expect(loaded).toHaveLength(1);
    expect(loaded[0].memory_id).toBe("MEM1");

    await clear_story_vectors("s1");
    expect(await load_story_vectors("s1", "Supabase/gte-small:q8:384")).toEqual([]);
  });
});

describe("prune_legacy_vectors (owner-scoped cache migration)", () => {
  beforeEach(async () => {
    await db.memory_vectors.clear();
  });

  it("prunes bare-key rows while keeping scoped rows", async () => {
    await upsert_story_vectors([
      { memory_id: "EVENT", story_id: "s9", model_key: "m", text_hash: 1, scale: 1, vec_i8: new Int8Array([1]), updated_at: 1 },
      { memory_id: "AI:EVENT", story_id: "s9", model_key: "m", text_hash: 1, scale: 1, vec_i8: new Int8Array([2]), updated_at: 2 },
    ]);

    expect(await prune_legacy_vectors("s9", "m")).toBe(1);

    const loaded = await load_story_vectors("s9", "m");
    expect(loaded.map((r) => r.memory_id)).toEqual(["AI:EVENT"]);

    expect(await prune_legacy_vectors("s9", "m")).toBe(0);
  });

  it("isolates memory_vectors across stories with identical memory_id", async () => {
    await upsert_story_vectors([
      { memory_id: "AI:FIRST", story_id: 1, model_key: "m", text_hash: 1, scale: 1, vec_i8: new Int8Array([1]), updated_at: 1 },
      { memory_id: "AI:FIRST", story_id: 2, model_key: "m", text_hash: 2, scale: 1, vec_i8: new Int8Array([2]), updated_at: 2 },
    ]);

    expect(await load_story_vectors(1, "m")).toHaveLength(1);
    expect(await load_story_vectors(2, "m")).toHaveLength(1);
  });

  it("scopes round_checkpoint to story_id and avoids UUID handle fallback", () => {
    save_round_checkpoint(7, "42");
    expect(load_round_checkpoint("42")).toBe(7);
    expect(load_round_checkpoint("99")).toBeNull();
    clear_round_checkpoint();

    const entity = normalize_entity({ id: "11111111-2222-4333-8444-555555555555", name: "Kael" });
    expect(entity.handle).toBe("KAEL");
  });

  it("upgrades an existing v4 memory_vectors store to v6 compound PK without UpgradeError", async () => {
    const { default: Dexie } = await import("dexie");
    const name = `rpglitch-upgrade-test-${Date.now()}`;
    const v4 = new Dexie(name);
    v4.version(4).stores({ memory_vectors: "[memory_id+model_key], [story_id+model_key], story_id, model_key, text_hash" });
    await v4.open();
    await v4
      .table("memory_vectors")
      .put({ memory_id: "AI:OLD", story_id: 1, model_key: "m", text_hash: 1, scale: 1, vec_i8: new Int8Array([1]), updated_at: 1 });
    v4.close();

    const v6 = new Dexie(name);
    v6.version(4).stores({ memory_vectors: "[memory_id+model_key], [story_id+model_key], story_id, model_key, text_hash" });
    v6.version(5).stores({ memory_vectors: null });
    v6.version(6).stores({ memory_vectors: "[story_id+memory_id+model_key], [story_id+model_key], story_id, model_key, text_hash" });
    await v6.open();
    await v6
      .table("memory_vectors")
      .put({ memory_id: "AI:NEW", story_id: 1, model_key: "m", text_hash: 2, scale: 1, vec_i8: new Int8Array([2]), updated_at: 2 });
    expect(await v6.table("memory_vectors").toArray()).toHaveLength(1);
    v6.close();
    await Dexie.delete(name);
  });
});
