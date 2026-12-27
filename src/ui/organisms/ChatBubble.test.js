/**
 * @file src/ui/organisms/ChatBubble.test.js
 * Unit tests for Storymode entity actions on speaker gutters, accessible labels, and D9C right-click suppression.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/svelte";
import { app, execution, session } from "@state";
import * as engine from "@engine";
import ChatBubble from "./ChatBubble.svelte";

const get_test_actions = (type) => {
  const actions = [
    {
      label:
        type === "ai" ? "Generate AI Character Image"
        : type === "user" ? "Generate User Persona Image"
        : "Generate Fractal Image",
      icon: "camera",
      disabled: execution.busy,
      handler: () => void engine.capture_story_image({ subject: type, kind: type === "fractal" ? "fractal" : "character" }).catch(() => {}),
    },
  ];
  if (app.settings.dev_mode) {
    const active = engine.is_ai_vs_ai_active();
    actions.push(
      { label: "Mock Message", icon: "play", disabled: execution.busy, handler: () => engine.run_mock(type) },
      {
        label: active ? "Stop AI vs AI" : "AI vs AI Auto-Play",
        icon: active ? "octagon" : "refresh",
        disabled: execution.busy && !active,
        handler: () => engine.toggle_ai_vs_ai(),
      },
    );
  }
  return actions;
};

describe("ChatBubble Storymode gutter actions & a11y", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    app.settings.dev_mode = false;
    execution.phase = "idle";
    session.active_ai = { id: "ai-1", name: "Nova", type: "character" };
    session.active_user = { id: "user-1", name: "Kai", type: "character" };
    session.active_fractal = { id: "frac-1", name: "Spire", type: "fractal" };
  });

  it("uses 'Open <name> profile' aria-label on speaker gutter and preserves native right-click", async () => {
    const { getByLabelText } = render(ChatBubble, { id: "m1", text: "Hello there", sender: "ai", get_entity_actions: get_test_actions });

    const gutter_btn = getByLabelText("Open Nova profile");
    expect(gutter_btn).toBeTruthy();

    const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    gutter_btn.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });

  it("renders Generate AI Character Image on AI gutter and disables it while busy", () => {
    execution.phase = "generating";
    const { getByLabelText } = render(ChatBubble, { id: "m2", text: "Working...", sender: "ai", get_entity_actions: get_test_actions });

    const img_btn = getByLabelText("Generate AI Character Image");
    expect(img_btn.hasAttribute("disabled")).toBe(true);
  });

  it("keeps Stop AI vs AI enabled while busy when dev_mode is true and AI vs AI is active", () => {
    app.settings.dev_mode = true;
    execution.phase = "generating";
    vi.spyOn(engine, "is_ai_vs_ai_active").mockReturnValue(true);

    const { getByLabelText } = render(ChatBubble, { id: "m3", text: "Auto-playing", sender: "ai", get_entity_actions: get_test_actions });

    const stop_btn = getByLabelText("Stop AI vs AI");
    expect(stop_btn.hasAttribute("disabled")).toBe(false);
    const mock_btn = getByLabelText("Mock Message");
    expect(mock_btn.hasAttribute("disabled")).toBe(true);
  });

  it("calls capture_story_image when clicking the gutter image button", async () => {
    const spy = vi.spyOn(engine, "capture_story_image").mockResolvedValue();
    const { getByLabelText } = render(ChatBubble, { id: "m4", text: "Hi", sender: "user", get_entity_actions: get_test_actions });

    const btn = getByLabelText("Generate User Persona Image");
    await fireEvent.click(btn);
    expect(spy).toHaveBeenCalledWith({ subject: "user", kind: "character" });
  });
});
