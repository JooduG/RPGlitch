import { describe, expect, it, vi } from "vitest";
import { create_embedder_worker } from "./embedder.js";

describe("create_embedder_worker", () => {
  it("degrades gracefully to null (Tier 0) and surfaces degraded status when Worker is unavailable", async () => {
    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const worker = create_embedder_worker();
    expect(worker.is_ready()).toBe(false);
    expect(worker.get_status()).toBe("idle");
    expect(worker.get_model_key()).toContain(":q8:384");
    expect(await worker.embed_query("test")).toBeNull();
    expect(await worker.embed(["test"])).toBeNull();
    expect(worker.get_status()).toBe("degraded");
    expect(worker.get_last_error()).toBeTruthy();
    warn_spy.mockRestore();
  });
});
