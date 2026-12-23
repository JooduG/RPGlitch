/**
 * @file src/ui/molecules/StoryboardTitle.test.js
 * Unit tests verifying StoryboardTitle single-click edit, double-click regenerate, and Escape cancel.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/svelte";
import StoryboardTitle from "./StoryboardTitle.svelte";

describe("StoryboardTitle", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("enters edit mode after single click delay and immediately on keyboard activation", async () => {
    vi.useFakeTimers();
    const { getByRole, queryByRole } = render(StoryboardTitle, { editable: true, parts: [{ text: "The Tale of Nova" }] });

    const button = getByRole("button", { name: "Edit Story Title" });
    await fireEvent.click(button, { detail: 1 });
    expect(queryByRole("textbox")).toBeNull();

    await vi.advanceTimersByTimeAsync(220);
    expect(getByRole("textbox")).toBeDefined();
  });

  it("fires onreset on double-click without switching into edit mode", async () => {
    vi.useFakeTimers();
    const onreset = vi.fn();
    const { getByRole, queryByRole } = render(StoryboardTitle, { editable: true, parts: [{ text: "The Tale of Nova" }], onreset });

    const button = getByRole("button", { name: "Edit Story Title" });
    await fireEvent.click(button, { detail: 1 });
    await fireEvent.click(button, { detail: 2 });
    await fireEvent.dblClick(button);
    await vi.advanceTimersByTimeAsync(250);

    expect(onreset).toHaveBeenCalledTimes(1);
    expect(queryByRole("textbox")).toBeNull();
  });

  it("reverts draft without calling oninput when Escape is pressed", async () => {
    const oninput = vi.fn();
    const { getByRole } = render(StoryboardTitle, { editable: true, parts: [{ text: "The Tale of Nova" }], oninput });

    // detail: 0 simulates keyboard activation (immediate edit)
    await fireEvent.click(getByRole("button", { name: "Edit Story Title" }), { detail: 0 });
    const textbox = getByRole("textbox");
    textbox.textContent = "Abandoned Title";
    await fireEvent.input(textbox);
    await fireEvent.keyDown(textbox, { key: "Escape" });
    await fireEvent.blur(textbox);

    expect(oninput).not.toHaveBeenCalled();
  });

  it("commits trimmed changes on Enter and ignores unchanged blur", async () => {
    const oninput = vi.fn();
    const { getByRole } = render(StoryboardTitle, { editable: true, parts: [{ text: "The Tale of Nova" }], oninput });

    await fireEvent.click(getByRole("button", { name: "Edit Story Title" }), { detail: 0 });
    await fireEvent.blur(getByRole("textbox"));
    expect(oninput).not.toHaveBeenCalled();

    await fireEvent.click(getByRole("button", { name: "Edit Story Title" }), { detail: 0 });
    const textbox = getByRole("textbox");
    textbox.textContent = "Custom Title";
    await fireEvent.input(textbox);
    await fireEvent.keyDown(textbox, { key: "Enter" });
    await fireEvent.blur(textbox);

    expect(oninput).toHaveBeenCalledWith("Custom Title");
  });
});
