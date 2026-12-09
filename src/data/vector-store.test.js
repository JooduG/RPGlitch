import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db.js";
import { clear_story_vectors, load_story_vectors, upsert_story_vectors } from "./vector-store.js";

describe("vector-store", () => {
  beforeEach(async () => {
    await db.memory_vectors.clear();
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
