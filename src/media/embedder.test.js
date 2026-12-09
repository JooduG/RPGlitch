import { describe, expect, it } from "vitest";
import { create_embedder_worker } from "./embedder.js";

describe("create_embedder_worker", () => {
  it("degrades gracefully to null (Tier 0) when Worker is unavailable", async () => {
    const worker = create_embedder_worker();
    expect(worker.is_ready()).toBe(false);
    expect(worker.get_model_key()).toContain(":q8:384");
    expect(await worker.embed_query("test")).toBeNull();
    expect(await worker.embed(["test"])).toBeNull();
  });
});
