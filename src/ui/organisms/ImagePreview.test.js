import { beforeEach, describe, expect, it, vi } from "vitest";
import { visual_engine } from "@media";
import { session } from "@state";
import {
  close_image_preview,
  close_regenerate,
  image_picker,
  image_preview,
  open_image_preview,
  open_picker,
  run_image_regeneration,
  select_candidate,
} from "./ImagePreview.svelte.js";

describe("ImagePreview.svelte.js controller", () => {
  beforeEach(() => {
    close_image_preview();
    close_regenerate();
    vi.restoreAllMocks();
  });

  it("opens and closes lightbox preview state", () => {
    open_image_preview("data:image/png;base64,ABC", "Caption");
    expect(image_preview.active).toBe(true);
    expect(image_preview.src).toBe("data:image/png;base64,ABC");
    expect(image_preview.caption).toBe("Caption");

    close_image_preview();
    expect(image_preview.active).toBe(false);
  });

  it("errors cleanly when regenerating without context or prompt", async () => {
    await run_image_regeneration({});
    expect(image_picker.error).toContain("No image context");

    await run_image_regeneration({ key: "msg-1:0", prompt: "" });
    expect(image_picker.error).toContain("No prompt found");
  });

  it("generates candidates, opens picker, and invokes on_select", async () => {
    vi.spyOn(visual_engine, "generate_candidates").mockResolvedValue([
      { index: 0, url: "url-1", metadata: { seed: 1 } },
      { index: 1, url: "url-2", metadata: { seed: 2 } },
    ]);
    const on_select = vi.fn();

    await run_image_regeneration({ key: "msg-1:0", prompt: "A detailed neon alleyway scene in the rain", mode: "story", on_select });

    expect(image_picker.isReady("msg-1:0")).toBe(true);
    open_picker();
    expect(image_picker.picker_open).toBe(true);

    select_candidate(1);
    expect(on_select).toHaveBeenCalledWith(expect.objectContaining({ url: "url-2" }), 1);
  });

  it("increments request_id on close_regenerate to guard against stale regeneration batches", () => {
    const before_req = image_picker.request_id;
    close_regenerate();
    expect(image_picker.request_id).toBeGreaterThan(before_req);
  });

  it("accepts a single 1-of-3 candidate and opens the picker", async () => {
    vi.spyOn(visual_engine, "generate_candidates").mockResolvedValue([{ index: 0, url: "url-only", metadata: { seed: 7 } }]);
    await run_image_regeneration({ key: "msg-2:0", prompt: "A lone lantern in fog", mode: "story" });
    expect(image_picker.isReady("msg-2:0")).toBe(true);
    open_picker();
    expect(image_picker.picker_open).toBe(true);
  });

  it("forwards active story visual_style as explicit_style during regeneration refinement", async () => {
    const prev_story = session.active_story;
    session.active_story = { id: "story-style-test", visual_style: "cyberpunk" };
    try {
      const refine_prompt = vi.fn().mockResolvedValue({ prompt: "Refined neon alley prompt", negative_prompt: "blurry" });
      vi.spyOn(visual_engine, "generate_candidates").mockResolvedValue([{ index: 0, url: "url-styled", metadata: { seed: 9 } }]);

      await run_image_regeneration({ key: "msg-style:0", prompt: "short draft", mode: "story", refine_prompt });

      expect(refine_prompt).toHaveBeenCalledTimes(1);
      expect(refine_prompt.mock.calls[0][3]).toBe("cyberpunk");
    } finally {
      session.active_story = prev_story;
    }
  });
});
