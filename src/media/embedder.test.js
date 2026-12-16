import { describe, expect, it, vi } from "vitest";
import { create_embedder_worker } from "./embedder.svelte.js";

describe("create_embedder_worker", () => {
  it("degrades gracefully to null (Tier 0) and surfaces degraded status when WebGPU is unavailable", async () => {
    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const worker = create_embedder_worker();
    expect(worker.is_ready()).toBe(false);
    expect(worker.get_status()).toBe("idle");
    expect(worker.status).toBe("idle");
    expect(worker.progress).toBeNull();
    expect(worker.get_model_key()).toBe("embeddinggemma-2-text-270m:gpu");

    expect(await worker.embed_query("test")).toBeNull();
    expect(await worker.embed(["test"])).toBeNull();
    expect(worker.get_status()).toBe("degraded");
    expect(worker.get_last_error()).toBeTruthy();

    await worker.recycle();
    expect(worker.get_status()).toBe("idle");
    expect(worker.get_last_error()).toBeNull();
    warn_spy.mockRestore();
  });

  it("degrades immediately when Save-Data is enabled", async () => {
    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const original_nav = globalThis.navigator;
    vi.stubGlobal("navigator", { connection: { saveData: true } });

    const worker = create_embedder_worker();
    expect(await worker.init()).toBe(false);
    expect(worker.status).toBe("degraded");
    expect(worker.last_error).toContain("Save-Data");

    vi.stubGlobal("navigator", original_nav);
    warn_spy.mockRestore();
  });
});
