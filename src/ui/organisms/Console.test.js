/**
 * @file src/ui/Console.test.js
 * Unit test suite verifying Console & settings state.
 */
import { describe, expect, it, vi } from "vitest";
import { render, act } from "@testing-library/svelte";

import { app, session } from "@state";
import Console from "./Console.svelte";
import * as engine from "@engine";

describe("Console & Settings State", () => {
  it("keeps dev_grid_visible decoupled from dev_mode (independent toggles)", async () => {
    app.settings.dev_mode = true;
    app.settings.dev_grid_visible = false;
    await app.save_settings();
    expect(app.settings.dev_grid_visible).toBe(false);

    app.settings.dev_mode = false;
    app.settings.dev_grid_visible = true;
    await app.save_settings();
    expect(app.settings.dev_grid_visible).toBe(true);
  });

  it("preserves active story session when returning to storyboard view", async () => {
    const mock_story_id = "test-active-story-123";
    session.active_id = mock_story_id;
    await session.set_active(mock_story_id);

    // Switch view to storyboard (same action triggered by Return to Storyboard)
    await app.set_view("storyboard");

    expect(app.view).toBe("storyboard");
    expect(session.active_id).toBe(mock_story_id);
  });

  it("triggers ghostwriter from the direct Ghostwrite button and disables it while busy", async () => {
    const ghostwriter_spy = vi.spyOn(engine, "generate_user_draft").mockResolvedValue("Generated ghost text");
    app.view = "storymode";
    const { execution } = await import("@state");
    execution.phase = "idle";

    const { getByLabelText } = render(Console);
    const btn = getByLabelText("Ghostwrite");

    expect(btn.hasAttribute("disabled")).toBe(false);
    expect(ghostwriter_spy).toHaveBeenCalledTimes(0);

    await act(() => {
      btn.click();
    });

    expect(ghostwriter_spy).toHaveBeenCalledTimes(1);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    execution.phase = "generating";
    await act(async () => {
      await Promise.resolve();
    });
    expect(getByLabelText("Ghostwrite").hasAttribute("disabled")).toBe(true);
    execution.phase = "idle";

    ghostwriter_spy.mockRestore();
  });
});
