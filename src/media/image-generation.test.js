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
    expect(sent).toEqual({ prompt: expect.any(String), resolution: expect.any(String), seed: expect.any(Number) });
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

  it("preserves well-formed Perchance alternations through sanitize_visual_text and visual_engine.generate", async () => {
    expect(sanitize_visual_text("{35mm|28mm} prime lens")).toBe("{35mm|28mm} prime lens");
    expect(sanitize_visual_text("{ink|charcoal|graphite} sketch")).toBe("{ink|charcoal|graphite} sketch");
    expect(sanitize_visual_text("soft {glow|}")).toBe("soft {glow|}");

    const mock_fn = vi.fn().mockResolvedValue({ dataUrl: "data:image/png;base64,BBB", inputs: { seed: 77 } });
    window.generate_image = mock_fn;
    await visual_engine.generate("Portrait, {35mm|28mm} lens", { mode: "character" });
    expect(mock_fn.mock.calls[0][0].prompt).toBe("Portrait, {35mm|28mm} lens");
  });

  it("unwraps taxonomy-wrapped alternations so the alternation survives", () => {
    expect(sanitize_visual_text("[STREET_OPTICS: {35mm|28mm} prime lens]")).toBe("{35mm|28mm} prime lens");
  });

  it("strips unbalanced braces while keeping surrounding prose and later valid alternations", () => {
    expect(sanitize_visual_text("misty {alley with no close")).toBe("misty alley with no close");
    expect(sanitize_visual_text("misty {alley, {35mm|28mm} lens")).toBe("misty alley, {35mm|28mm} lens");
    const stray_close = sanitize_visual_text("misty alley } tail");
    expect(stray_close).not.toContain("{");
    expect(stray_close).not.toContain("}");
    expect(stray_close).toBe("misty alley  tail");
    expect(sanitize_visual_text("{a|b}}")).toBe("{a|b}");
  });

  it("strips braces without a pipe, nested braces, and brackets inside braces", () => {
    expect(sanitize_visual_text("A {rainy} street")).toBe("A rainy street");
    expect(sanitize_visual_text("{outer {a|b}|c}")).toBe("outer a|b|c");
    expect(sanitize_visual_text("{a [b]|c}")).toBe("a b|c");
  });

  it("keeps cyberpunk and synthwave unlocked from 2D digital art", () => {
    for (const id of ["cyberpunk", "synthwave"]) {
      expect(VISUAL_STYLES[id].prompt).not.toMatch(/digital concept art|matte painting|digital poster|airbrushed/i);
    }
  });
});
