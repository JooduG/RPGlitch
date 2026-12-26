/**
 * @file src/ui/organisms/CardHover.test.js
 * Unit test suite verifying Final Trinity hover mounting, unique SVG IDs,
 * pointer pupil tracking, empty Storyboard slot icon animations, Profile action
 * propagation, card pickup clicks, and reduced-motion fallback.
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

const USER_ENTITY = {
  id: "user-1",
  name: "Karl",
  type: "character",
  summary: "Fast gladiator with neon heart.",
  profile_picture: "https://example.com/karl.png",
  signature_color: "oklch(0.87 0.16 90)",
};

const FRACTAL_ENTITY = {
  id: "fractal-1",
  name: "Nova City",
  type: "fractal",
  summary: "The city that never sleeps.",
  profile_picture: "https://example.com/nova.png",
  signature_color: "oklch(0.65 0.18 320)",
};

describe("CardHover on filled and empty Storyboard slots", () => {
  beforeEach(() => {
    app.view = "storyboard";
    app.selected_ai = AI_ENTITY;
    app.selected_user = USER_ENTITY;
    app.selected_fractal = FRACTAL_ENTITY;
    app.profile_open = false;
    app.transitioning_profile = false;
    motion.is_reduced = false;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callback(0);
      return 1;
    });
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

  it("warms the AI hexagon layers, watchmaker ticks, and shutter scrim on hover", async () => {
    const { container } = render(EntityCard, { variant: "slot", type: "ai", entity: AI_ENTITY });
    expect(container.querySelectorAll("[data-card-hover-hexagon-layer]").length).toBe(0);
    expect(container.querySelector(".card-hover-ai-scrim")).not.toBeNull();

    await fireEvent.mouseEnter(container.querySelector("[data-card-hover]"));

    expect(container.querySelectorAll("[data-card-hover-hexagon-layer]").length).toBe(3);
    expect(container.querySelectorAll("[data-card-hover-tick-outer] line").length).toBe(24);
    expect(container.querySelectorAll("[data-card-hover-tick-inner] line").length).toBe(12);
  });

  it("renders 3 nautilus spiral layers, split title characters, and unique SVG IDs on Fractal slots", async () => {
    const first = render(EntityCard, { variant: "slot", type: "fractal", entity: FRACTAL_ENTITY });
    const second = render(EntityCard, { variant: "slot", type: "fractal", entity: FRACTAL_ENTITY });

    await fireEvent.mouseEnter(first.container.querySelector("[data-card-hover]"));
    await fireEvent.mouseEnter(second.container.querySelector("[data-card-hover]"));

    expect(first.container.querySelectorAll("[data-card-hover-spiral-layer]").length).toBe(3);
    expect(first.container.querySelectorAll(".card-hover-fractal-character").length).toBe(FRACTAL_ENTITY.name.length);

    const first_clip_id = first.container.querySelector("clipPath")?.getAttribute("id");
    const second_clip_id = second.container.querySelector("clipPath")?.getAttribute("id");
    expect(first_clip_id).toBeTruthy();
    expect(second_clip_id).toBeTruthy();
    expect(first_clip_id).not.toBe(second_clip_id);

    first.unmount();
    second.unmount();
  });

  it("renders 3 vesica eye-lens layers, split title characters, and tracks pupil pointer on User slots", async () => {
    const { container } = render(EntityCard, { variant: "slot", type: "user", entity: USER_ENTITY });
    const hover_root = container.querySelector("[data-card-hover]");
    vi.spyOn(hover_root, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 200, height: 300 });

    await fireEvent.mouseEnter(hover_root);
    expect(container.querySelectorAll("[data-card-hover-lens-layer]").length).toBe(3);
    expect(container.querySelectorAll(".card-hover-user-character").length).toBe(USER_ENTITY.name.length);

    await fireEvent.pointerMove(hover_root, { clientX: 200, clientY: 0 });
    expect(hover_root.style.getPropertyValue("--card-hover-pupil-x")).toBe("2.10px");
    expect(hover_root.style.getPropertyValue("--card-hover-pupil-y")).toBe("-1.10px");

    await fireEvent.pointerLeave(hover_root);
    expect(hover_root.style.getPropertyValue("--card-hover-pupil-x")).toBe("0px");
    expect(hover_root.style.getPropertyValue("--card-hover-pupil-y")).toBe("0px");
  });

  it("renders minimalist animated icons on empty Storyboard slots with unique Fractal clip IDs and User pupil tracking", async () => {
    const ai_empty = render(EntityCard, { variant: "slot", type: "ai", entity: undefined, role_label: "AI Character" });
    expect(ai_empty.container.querySelector('[data-empty-slot-icon="ai"]')).not.toBeNull();
    ai_empty.unmount();

    const fractal_first = render(EntityCard, { variant: "slot", type: "fractal", entity: undefined, role_label: "Fractal" });
    const fractal_second = render(EntityCard, { variant: "slot", type: "fractal", entity: undefined, role_label: "Fractal" });
    expect(fractal_first.container.querySelector('[data-empty-slot-icon="fractal"]')).not.toBeNull();
    const first_clip_id = fractal_first.container.querySelector("clipPath")?.getAttribute("id");
    const second_clip_id = fractal_second.container.querySelector("clipPath")?.getAttribute("id");
    expect(first_clip_id).toBeTruthy();
    expect(second_clip_id).toBeTruthy();
    expect(first_clip_id).not.toBe(second_clip_id);
    fractal_first.unmount();
    fractal_second.unmount();

    const user_empty = render(EntityCard, { variant: "slot", type: "user", entity: undefined, role_label: "User Persona" });
    const card_root = user_empty.container.querySelector("[data-card-root]");
    expect(user_empty.container.querySelector('[data-empty-slot-icon="user"]')).not.toBeNull();
    vi.spyOn(card_root, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 200, height: 300 });

    await fireEvent.pointerMove(card_root, { clientX: 0, clientY: 300 });
    expect(card_root.style.getPropertyValue("--card-hover-pupil-x")).toBe("-2.10px");
    expect(card_root.style.getPropertyValue("--card-hover-pupil-y")).toBe("1.10px");

    await fireEvent.pointerLeave(card_root);
    expect(card_root.style.getPropertyValue("--card-hover-pupil-x")).toBe("0px");
    expect(card_root.style.getPropertyValue("--card-hover-pupil-y")).toBe("0px");
    user_empty.unmount();
  });

  it("Open Profile button stops propagation, opens profile, and does not trigger swap", async () => {
    const on_swap = vi.fn();
    const toggle_spy = vi.spyOn(app, "toggle_profile").mockResolvedValue(undefined);
    const { getByLabelText } = render(EntityCard, { variant: "slot", type: "ai", entity: AI_ENTITY, onclick: on_swap });

    await fireEvent.click(getByLabelText("Open Profile"));

    expect(toggle_spy).toHaveBeenCalledWith(true, AI_ENTITY, "ai");
    expect(on_swap).not.toHaveBeenCalled();
  });

  it("Pick Up button triggers slot pickup onclick and not Profile, while filled card body click does nothing", async () => {
    const on_pickup = vi.fn();
    const toggle_spy = vi.spyOn(app, "toggle_profile").mockResolvedValue(undefined);
    const { container, getByLabelText } = render(EntityCard, { variant: "slot", type: "ai", entity: AI_ENTITY, onclick: on_pickup });

    await fireEvent.click(container.querySelector("[data-card-root]"));
    expect(on_pickup).not.toHaveBeenCalled();
    expect(toggle_spy).not.toHaveBeenCalled();

    await fireEvent.click(getByLabelText("Pick Up"));
    expect(on_pickup).toHaveBeenCalledTimes(1);
    expect(toggle_spy).not.toHaveBeenCalled();
  });

  it("empty slot click still triggers onclick to open CardHand", async () => {
    const on_select = vi.fn();
    const { container } = render(EntityCard, { variant: "slot", type: "ai", entity: undefined, role_label: "AI Character", onclick: on_select });

    await fireEvent.click(container.querySelector("[data-card-root]"));
    expect(on_select).toHaveBeenCalledTimes(1);
  });

  it("labels filled slots with entity name and removes button role from the card root", () => {
    const { container } = render(EntityCard, { variant: "slot", type: "ai", entity: AI_ENTITY });
    const root = container.querySelector("[data-card-root]");
    expect(root?.getAttribute("aria-label")).toBe("Orion");
    expect(root?.getAttribute("role")).toBeNull();
  });

  it("reduced motion keeps the hover shell and Open Profile / Pick Up buttons but mounts no animated layers", async () => {
    motion.is_reduced = true;
    const { container, getByLabelText } = render(EntityCard, { variant: "slot", type: "fractal", entity: FRACTAL_ENTITY });

    await fireEvent.mouseEnter(container.querySelector("[data-card-hover]"));

    expect(container.querySelector("[data-card-hover]")).not.toBeNull();
    expect(container.querySelectorAll("[data-card-hover-spiral-layer]").length).toBe(0);
    expect(getByLabelText("Open Profile")).toBeTruthy();
    expect(getByLabelText("Pick Up")).toBeTruthy();
  });
});
