/**
 * @file src/media/image-generation.test.js
 * Unit tests verifying Perchance image dispatcher and visual_engine facade.
 */
import { VISUAL_STYLES } from "@definitions";
import { sanitize_visual_text } from "@simulation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { visual_engine } from "./image-generation.js";

describe("image-generation", () => {
  beforeEach(() => {
    visual_engine.reset();
  });

  afterEach(() => {
    delete window.generate_image;
    vi.restoreAllMocks();
  });

  it("returns an offline SVG fallback with seed metadata when no host engine is available", async () => {
    const res = await visual_engine.generate("Neon {city} [alley] @USER", { resolution: "512x768" });
    expect(res.image_url.startsWith("data:image/svg+xml;utf8,")).toBe(true);
    expect(res.metadata.offline).toBe(true);
    expect(res.metadata.resolution).toBe("512x768");
    expect(typeof res.metadata.seed).toBe("number");
  });

  it("discovers window.generate_image, sanitizes payloads, and propagates inputs.seed", async () => {
    const mock_fn = vi.fn().mockResolvedValue({ dataUrl: "data:image/png;base64,AAA", inputs: { seed: 4242 } });
    window.generate_image = mock_fn;

    const res = await visual_engine.generate("A {rainy} [street] @AI", { mode: "story" });
    expect(mock_fn).toHaveBeenCalledTimes(1);
    const sent = mock_fn.mock.calls[0][0];
    expect(sent.prompt).not.toContain("{");
    expect(sent.prompt).not.toContain("}");
    expect(sent.prompt).not.toContain("[");
    expect(sent.prompt).not.toContain("]");
    expect(sent.prompt).not.toContain("@");
    expect(res.image_url).toBe("data:image/png;base64,AAA");
    expect(res.seed).toBe(4242);
    expect(res.metadata.seed).toBe(4242);
  });

  it("rejects immediately with AbortError when signal is aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const engine = vi.fn();

    await expect(visual_engine.generate("A portrait", { signal: controller.signal, engine })).rejects.toMatchObject({ name: "AbortError" });
    expect(engine).not.toHaveBeenCalled();
  });

  it("generates candidates while tolerating partial failures and resets cleanly", async () => {
    let call_count = 0;
    window.generate_image = vi.fn().mockImplementation(async () => {
      call_count += 1;
      if (call_count === 2) throw new Error("Transient failure");
      return { dataUrl: `data:image/png;base64,IMG${call_count}` };
    });

    const candidates = await visual_engine.generate_candidates("A misty alley", { count: 3 });
    expect(candidates).toHaveLength(2);
    expect(candidates.map((c) => c.index)).toEqual([0, 2]);
    expect(candidates[0].url).toBe("data:image/png;base64,IMG1");

    expect(() => visual_engine.reset()).not.toThrow();
  });

  it("strips uppercase semantic bracket keys in sanitize_visual_text while keeping plain bracketed words", () => {
    expect(sanitize_visual_text("[ARTIFACTS: blurry, low resolution], [ANATOMY: bad anatomy]")).toBe("blurry, low resolution, bad anatomy");
    expect(sanitize_visual_text("blurry [text]")).toBe("blurry text");
  });

  it("keeps all VISUAL_STYLES negative_prompt entries flat with no bracket or KEY: prefixes", () => {
    for (const [id, style] of Object.entries(VISUAL_STYLES)) {
      expect(style.negative_prompt, `style ${id}`).not.toMatch(/[[\]{}]/);
      expect(style.negative_prompt, `style ${id}`).not.toMatch(/\b[A-Z][A-Z0-9_]*:\s*/);
    }
  });

  it("keeps cyberpunk and synthwave unlocked from 2D digital art and photographic bans", () => {
    for (const id of ["cyberpunk", "synthwave"]) {
      expect(VISUAL_STYLES[id].prompt).not.toMatch(/digital concept art|matte painting|digital poster|airbrushed/i);
    }
    expect(VISUAL_STYLES.synthwave.negative_prompt).not.toMatch(/documentary photograph|traditional portrait/i);
  });
});
