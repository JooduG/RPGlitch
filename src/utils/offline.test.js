// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { get_mock_message, mock_generate_text, platform } from "./offline.js";

describe("offline platform boundary", () => {
  beforeEach(() => {
    delete globalThis.window.generate_text;
    delete globalThis.window.generate_image;
    delete globalThis.window.fetch_web;
  });

  afterEach(() => {
    delete globalThis.window.generate_text;
    delete globalThis.window.generate_image;
    delete globalThis.window.fetch_web;
  });

  describe("platform.generate_text", () => {
    it("returns null for getMetaObject when Perchance plugin is absent", () => {
      expect(platform.generate_text({ getMetaObject: true })).toBeNull();
    });

    it("delegates to Perchance generate_text when bound", () => {
      const stub = vi.fn().mockReturnValue({ idealMaxContextTokens: 8192 });
      globalThis.window.generate_text = stub;
      expect(platform.generate_text({ getMetaObject: true })).toEqual({ idealMaxContextTokens: 8192 });
      expect(stub).toHaveBeenCalledWith({ getMetaObject: true });
    });

    it("streams mock message once per chunk and resolves with full text", async () => {
      const on_chunk = vi.fn();
      const on_token = vi.fn();
      const result = await mock_generate_text({ onChunk: on_chunk, onToken: on_token });
      expect(result.text).toBe(get_mock_message());
      expect(on_chunk.mock.calls.map((c) => c[0]).join("")).toBe(get_mock_message());
      expect(on_token).not.toHaveBeenCalled();
    });

    it("supports cancellation via stop() and AbortSignal", async () => {
      const generation = mock_generate_text({});
      generation.stop();
      await expect(generation).rejects.toMatchObject({ name: "AbortError" });

      const controller = new AbortController();
      controller.abort();
      await expect(mock_generate_text({ signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    });
  });

  describe("platform.generate_image", () => {
    it("returns offline SVG data URI when Perchance plugin is absent", () => {
      const result = platform.generate_image({ resolution: "512x768", seed: 42 });
      expect(result.offline).toBe(true);
      expect(result.inputs).toEqual({ seed: 42 });
      expect(result.dataUrl).toContain("data:image/svg+xml;utf8,");
      expect(decodeURIComponent(result.dataUrl)).toContain("Offline visual preview");
    });

    it("delegates to Perchance generate_image when bound", () => {
      const stub = vi.fn().mockReturnValue({ dataUrl: "data:image/png;base64,abc", inputs: { seed: 7 } });
      globalThis.window.generate_image = stub;
      const result = platform.generate_image({ prompt: "test", resolution: "512x512", seed: 7 });
      expect(result).toEqual({ dataUrl: "data:image/png;base64,abc", inputs: { seed: 7 } });
      expect(stub).toHaveBeenCalledWith({ prompt: "test", resolution: "512x512", seed: 7 });
    });
  });

  describe("platform.fetch_web", () => {
    it("throws unavailable plugin error when fetch_web is absent outside local dev", async () => {
      await expect(platform.fetch_web("https://example.com/img.png")).rejects.toThrow("fetch_web plugin unavailable");
    });

    it("delegates to Perchance fetch_web when bound and validates HTTP status", async () => {
      globalThis.window.fetch_web = vi.fn().mockResolvedValue({ status: 404 });
      await expect(platform.fetch_web("https://example.com/missing.png")).rejects.toThrow("Page returned HTTP 404.");
    });
  });
});
