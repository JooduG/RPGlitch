/**
 * @file src/ui/organisms/CardHover.test.js
 * Unit test suite verifying Final Trinity hover mounting, Profile action
 * propagation, card pickup clicks, and reduced-motion fallback on filled
 * Storyboard slots (EntityCard variant="slot").
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent } from "@testing-library/svelte";
import EntityCard from "./EntityCard.svelte";
import { app } from "@state";
import { motion } from "@media";

const AI_ENTITY = {
  id: "ai-1",
  name: "Orion",
  type: "character",
  summary: "A very patient robot.",
  profile_picture: "https://example.com/orion.png",
  signature_color: "oklch(0.7 0.15 200)",
};

const FRACTAL_ENTITY = {
  id: "fr-1",
  name: "Nova City",
  type: "fractal",
  summary: "The city that never sleeps.",
  profile_picture: "https://example.com/nova.png",
  signature_color: "oklch(0.65 0.18 320)",
};

describe("CardHover on filled Storyboard slots", () => {
  beforeEach(() => {
    app.view = "storyboard";
    app.selected_ai = AI_ENTITY;
    app.selected_user = null;
    app.selected_fractal = FRACTAL_ENTITY;
    app.profile_open = false;
    app.transitioning_profile = false;
    motion.is_reduced = false;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    motion.is_reduced = false;
  });

  it("mounts only on filled slot variants", () => {
    const slot = render(EntityCard, { variant: "slot", type: "ai", entity: AI_ENTITY });
    expect(slot.container.querySelector("[data-card-hover]")).not.toBeNull();
    slot.unmount();

    const library = render(EntityCard, { variant: "library", type: "ai", entity: AI_ENTITY });
    expect(library.container.querySelector("[data-card-hover]")).toBeNull();
    library.unmount();

    const empty = render(EntityCard, { variant: "slot", type: "ai", entity: undefined, role_label: "AI Character" });
    expect(empty.container.querySelector("[data-card-hover]")).toBeNull();
  });

  it("warms the ai hex layers on first hover", async () => {
    const { container } = render(EntityCard, { variant: "slot", type: "ai", entity: AI_ENTITY });
    expect(container.querySelectorAll("[data-ch-hex-layer]").length).toBe(0);

    await fireEvent.mouseEnter(container.querySelector("[data-card-hover]"));

    expect(container.querySelectorAll("[data-ch-hex-layer]").length).toBe(3);
  });

  it("renders 8 kaleidoscope wedges and split title chars on fractal slots", async () => {
    const { container } = render(EntityCard, { variant: "slot", type: "fractal", entity: FRACTAL_ENTITY });

    await fireEvent.mouseEnter(container.querySelector("[data-card-hover]"));

    expect(container.querySelectorAll("[data-ch-wedge]").length).toBe(8);
    expect(container.querySelectorAll(".ch-fractal-char").length).toBe(FRACTAL_ENTITY.name.length);
  });

  it("Profile button stops propagation, opens profile, and does not trigger pickup", async () => {
    const on_pickup = vi.fn();
    const toggle_spy = vi.spyOn(app, "toggle_profile").mockResolvedValue(undefined);
    const { getByLabelText } = render(EntityCard, { variant: "slot", type: "ai", entity: AI_ENTITY, onclick: on_pickup });

    await fireEvent.click(getByLabelText("Profile"));

    expect(toggle_spy).toHaveBeenCalledWith(true, AI_ENTITY, "ai");
    expect(on_pickup).not.toHaveBeenCalled();
  });

  it("card body click triggers pickup onclick and not Profile", async () => {
    const on_pickup = vi.fn();
    const toggle_spy = vi.spyOn(app, "toggle_profile").mockResolvedValue(undefined);
    const { container } = render(EntityCard, { variant: "slot", type: "ai", entity: AI_ENTITY, onclick: on_pickup });

    await fireEvent.click(container.querySelector("[data-card-root]"));

    expect(on_pickup).toHaveBeenCalledTimes(1);
    expect(toggle_spy).not.toHaveBeenCalled();
  });

  it("labels filled slots as Change, not Open profile", () => {
    const { container } = render(EntityCard, { variant: "slot", type: "ai", entity: AI_ENTITY });
    expect(container.querySelector("[data-card-root]")?.getAttribute("aria-label")).toBe("Change Orion");
  });

  it("reduced motion keeps the hover shell and Profile button but mounts no animated layers", async () => {
    motion.is_reduced = true;
    const { container, getByLabelText } = render(EntityCard, { variant: "slot", type: "fractal", entity: FRACTAL_ENTITY });

    await fireEvent.mouseEnter(container.querySelector("[data-card-hover]"));

    expect(container.querySelector("[data-card-hover]")).not.toBeNull();
    expect(container.querySelectorAll("[data-ch-wedge]").length).toBe(0);
    expect(getByLabelText("Profile")).toBeTruthy();
  });
});
