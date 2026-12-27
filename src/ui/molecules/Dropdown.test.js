/**
 * @file src/ui/molecules/Dropdown.test.js
 * Unit tests for Dropdown search threshold, DEFAULT omission, inline vs header Clear, and keyboard clearing.
 */
import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Dropdown from "./Dropdown.svelte";

beforeAll(() => {
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn();
  }
});

function make_style_items(count) {
  const items = [{ value: "default", label: "No Style", tag: "DEFAULT" }];
  for (let i = 1; i <= count; i += 1) {
    items.push({ value: `style_${i}`, label: `Style ${i}` });
  }
  return items;
}

async function open_dropdown(label = "Select Style") {
  const trigger = screen.getByRole("combobox", { name: label });
  await fireEvent.keyDown(trigger, { key: "ArrowDown" });
  return trigger;
}

describe("Dropdown", () => {
  it("hides search, omits DEFAULT, and clears via selected-row Clear button on short lists", async () => {
    const onchange = vi.fn();
    const items = make_style_items(5);

    const { rerender } = render(Dropdown, { value: "default", items, label: "Select Style", onchange });
    await open_dropdown();

    expect(document.querySelector('[data-dropdown-search-input="true"]')).toBeNull();
    expect(screen.queryByRole("option", { name: /No Style/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();

    await rerender({ value: "style_2", items, label: "Select Style", onchange });
    const clear_buttons = screen.getAllByRole("button", { name: "Clear" });
    expect(clear_buttons).toHaveLength(1);

    const selected_option = screen.getByRole("option", { name: "Style 2" });
    expect(clear_buttons[0].parentElement).toBe(selected_option.parentElement);

    await fireEvent.click(clear_buttons[0]);
    expect(onchange).toHaveBeenCalledWith("default");
  });

  it("clears via Backspace and Delete on the open trigger for short lists", async () => {
    const onchange = vi.fn();
    const items = make_style_items(5);

    render(Dropdown, { value: "style_1", items, label: "Select Style", onchange });
    const trigger = await open_dropdown();
    await fireEvent.keyDown(trigger, { key: "Backspace" });
    expect(onchange).toHaveBeenNthCalledWith(1, "default");

    const onchange_delete = vi.fn();
    render(Dropdown, { value: "style_3", items, label: "Select Secondary Style", onchange: onchange_delete });
    const second_trigger = await open_dropdown("Select Secondary Style");
    await fireEvent.keyDown(second_trigger, { key: "Delete" });
    expect(onchange_delete).toHaveBeenCalledWith("default");
  });

  it("shows search and header-only Clear on long lists without Backspace wiping selection", async () => {
    const onchange = vi.fn();
    const items = make_style_items(14);

    render(Dropdown, { value: "style_2", items, label: "Select Long Style", onchange });
    await open_dropdown("Select Long Style");

    const search_input = document.querySelector('[data-dropdown-search-input="true"]');
    expect(search_input).not.toBeNull();
    expect(screen.queryByRole("option", { name: /No Style/i })).toBeNull();

    const clear_buttons = screen.getAllByRole("button", { name: "Clear" });
    expect(clear_buttons).toHaveLength(1);
    expect(clear_buttons[0].parentElement).toBe(search_input.parentElement);

    await fireEvent.keyDown(search_input, { key: "Backspace" });
    expect(onchange).not.toHaveBeenCalled();

    await fireEvent.click(clear_buttons[0]);
    expect(onchange).toHaveBeenCalledWith("default");
  });

  it("renders neither search nor Clear on short lists without a default item", async () => {
    const items = [
      { value: "ai", label: "AI Character" },
      { value: "user", label: "User Character" },
      { value: "fractal", label: "Fractal" },
    ];

    render(Dropdown, { value: "ai", items, label: "Use as Profile Picture" });
    await open_dropdown("Use as Profile Picture");

    expect(document.querySelector('[data-dropdown-search-input="true"]')).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });
});

/**
 * CHANGELOG
 * - 2026-12-27: Initial Dropdown unit test suite covering short/long search thresholds, DEFAULT omission, and Clear flows.
 */
