/**
 * @file src/ui/Storyboard.test.js
 * Unit test suite verifying Storyboard helpers and StoryboardController state/guards.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stories } from "@data";
import { chrono_engine } from "@engine";
import { motion } from "@media";
import { app, execution } from "@state";
import { compute_initials } from "@utils";
import { claimed_entity_lock, deck_geometry, StoryboardController, storyboard } from "./Storyboard.svelte.js";

// HELPER LOGIC TESTS

describe("compute_initials", () => {
  it("skips common name prefixes using the default stop list", () => {
    expect(compute_initials("Lord Benedict Silvers")).toBe("BS");
    expect(compute_initials("The One Ring")).toBe("OR");
    expect(compute_initials("Sir Reginald")).toBe("R");
    expect(compute_initials("Alexander The Great")).toBe("AG");
  });

  it("honors caller-supplied stop words", () => {
    expect(compute_initials("Sir Reginald", new Set(["sir"]))).toBe("R");
    expect(compute_initials("Alexander The Great", new Set([]))).toBe("ATG");
  });

  it("strips punctuation and non-letter characters, keeps unicode letters", () => {
    expect(compute_initials("María José")).toBe("MJ");
    expect(compute_initials("Glitch-7 (hacker)")).toBe("GH");
  });

  it("caps at three initials and falls back to the raw words when all are prefixes", () => {
    expect(compute_initials("Dr. Professor Lord")).toBe("P");
    expect(compute_initials("Dr Lord Prof")).toBe("DLP");
    expect(compute_initials("the", new Set(["the"]))).toBe("T");
  });

  it("returns ? for empty or symbol-only names", () => {
    expect(compute_initials("")).toBe("?");
    expect(compute_initials("   ")).toBe("?");
    expect(compute_initials(null)).toBe("?");
  });
});

describe("deck_geometry", () => {
  it("centers the deck below the slot with default pickup scale and clearance", () => {
    expect(deck_geometry({ width: 1000, height: 800 }, { width: 200, height: 300 })).toEqual({ left: 438, top: 567.5, width: 124, height: 186 });
  });

  it("clamps to the viewport origin when the deck would overflow", () => {
    expect(deck_geometry({ width: 100, height: 100 }, { width: 200, height: 100 })).toEqual({ left: 0, top: 22.5, width: 124, height: 62 });
  });

  it("respects custom pickup scale and deck clearance", () => {
    expect(deck_geometry({ width: 1000, height: 800 }, { width: 200, height: 300 }, { pickup_scale: 0.5, deck_clearance: 1 })).toEqual({
      left: 450,
      top: 650,
      width: 100,
      height: 150,
    });
  });
});

describe("claimed_entity_lock", () => {
  const ai = { id: "a1" };
  const user = { id: "u1" };
  const fractal = { id: "f1" };

  it("returns the first selected entity claimed by an active story", () => {
    expect(claimed_entity_lock([ai, user, fractal], ["u1"])).toBe(user);
    expect(claimed_entity_lock([ai, user, fractal], ["f1", "a1"])).toBe(ai);
  });

  it("returns null when no selected entity is claimed", () => {
    expect(claimed_entity_lock([ai, user, fractal], ["zz"])).toBeNull();
    expect(claimed_entity_lock([], ["a1"])).toBeNull();
  });

  it("ignores null/undefined slots and unmatched ids", () => {
    expect(claimed_entity_lock([ai, null, fractal], ["f1"])).toBe(fractal);
    expect(claimed_entity_lock([{ id: null }, { id: undefined }], [null])).toBeNull();
  });
});

// STORYBOARD CONTROLLER REACTIVITY & GUARD TESTS

describe("StoryboardController", () => {
  beforeEach(() => {
    app.view = "storyboard";
    app.selected_ai = null;
    app.selected_user = null;
    app.selected_fractal = null;
    app.selected_visual_style = null;
    app.selected_narrative_style = null;
    app.custom_story_title = "";
    app.characters = [];
    app.fractal_list = [];
    app.claimed_entity_ids.clear();
    execution.loading = false;
    motion.is_reduced = true;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("initializes with default non-shuffling state", () => {
    const controller = new StoryboardController();
    expect(controller.is_shuffling).toBe(false);
    expect(controller.begin_error).toBe("");
  });

  it("exports a singleton storyboard instance with reactive properties", () => {
    expect(storyboard).toBeDefined();
    expect(typeof storyboard.shuffle).toBe("function");
    expect(typeof storyboard.begin).toBe("function");
    expect(typeof storyboard.is_shuffling).toBe("boolean");
  });

  it("guards begin() while execution.loading is true", async () => {
    const controller = new StoryboardController();
    app.selected_ai = { id: "a1", name: "Nova" };
    app.selected_user = { id: "u1", name: "Alex" };
    app.selected_fractal = { id: "f1", name: "Spire" };
    execution.loading = true;

    const begin_spy = vi.spyOn(chrono_engine, "begin_selected_story").mockResolvedValue("story-1");
    await controller.begin();

    expect(begin_spy).not.toHaveBeenCalled();
  });

  it("sets begin_error and cleans selections when an entity is claimed by an active story", async () => {
    const controller = new StoryboardController();
    app.selected_ai = { id: "a1", name: "Nova" };
    app.selected_user = { id: "u1", name: "Alex" };
    app.selected_fractal = { id: "f1", name: "Spire" };

    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(stories, "active_entity_ids").mockResolvedValue(["a1"]);
    const load_spy = vi.spyOn(app, "load_entities").mockImplementation(async () => {
      app.claimed_entity_ids.add("a1");
    });
    const begin_spy = vi.spyOn(chrono_engine, "begin_selected_story").mockResolvedValue("story-1");

    await controller.begin();

    expect(begin_spy).not.toHaveBeenCalled();
    expect(load_spy).toHaveBeenCalledTimes(1);
    expect(controller.begin_error).toContain("Nova");
    expect(app.selected_ai).toBeNull();
    controller.clear_error();
  });

  it("clears draft selections and custom_story_title when begin() succeeds", async () => {
    const controller = new StoryboardController();
    app.selected_ai = { id: "a1", name: "Nova" };
    app.selected_user = { id: "u1", name: "Alex" };
    app.selected_fractal = { id: "f1", name: "Spire" };
    app.selected_visual_style = "synthwave";
    app.selected_narrative_style = "noir";
    app.custom_story_title = "My Custom Saga";

    vi.spyOn(stories, "active_entity_ids").mockResolvedValue([]);
    vi.spyOn(chrono_engine, "begin_selected_story").mockResolvedValue("story-99");
    vi.spyOn(app, "load_entities").mockResolvedValue(undefined);

    await controller.begin();

    expect(app.selected_ai).toBeNull();
    expect(app.selected_user).toBeNull();
    expect(app.selected_fractal).toBeNull();
    expect(app.selected_visual_style).toBeNull();
    expect(app.selected_narrative_style).toBeNull();
    expect(app.custom_story_title).toBe("");
  });

  it("commits styles and increments regenerate_count on shuffle()", async () => {
    const controller = new StoryboardController();
    app.characters = [
      { id: "c1", name: "Ada" },
      { id: "c2", name: "Kai" },
    ];
    app.fractal_list = [{ id: "f1", name: "Glass Sea" }];
    const before_count = app.card_hand.regenerate_count;

    await controller.shuffle();

    expect(app.selected_ai).not.toBeNull();
    expect(app.selected_user).not.toBeNull();
    expect(app.selected_ai.id).not.toBe(app.selected_user.id);
    expect(app.selected_fractal?.id).toBe("f1");
    expect(app.selected_visual_style).not.toBeNull();
    expect(app.selected_visual_style).not.toBe("default");
    expect(app.selected_narrative_style).not.toBeNull();
    expect(app.selected_narrative_style).not.toBe("default");
    expect(app.card_hand.regenerate_count).toBe(before_count + 1);
  });

  it("pick_up_slot preserves the current selection and opens its hand; cancelling leaves it intact", () => {
    const controller = new StoryboardController();
    app.selected_ai = { id: "a1", name: "Nova" };
    app.selected_user = { id: "u1", name: "Alex" };
    app.selected_fractal = { id: "f1", name: "Spire" };
    app.card_hand.open = false;

    controller.pick_up_slot("ai");

    expect(app.selected_ai?.id).toBe("a1");
    expect(app.selected_user?.id).toBe("u1");
    expect(app.selected_fractal?.id).toBe("f1");
    expect(app.card_hand.open).toBe(true);
    expect(app.card_hand.type).toBe("ai");

    // Cancelling the picker keeps the original selection intact
    app.card_hand.open = false;
    expect(app.selected_ai?.id).toBe("a1");
  });

  it("pick_up_slot followed by select_entity commits the replacement", () => {
    const controller = new StoryboardController();
    app.selected_ai = { id: "a1", name: "Nova" };
    app.selected_user = { id: "u1", name: "Alex" };
    app.selected_fractal = { id: "f1", name: "Spire" };

    controller.pick_up_slot("fractal");
    expect(app.selected_fractal?.id).toBe("f1");
    expect(app.card_hand.type).toBe("fractal");

    app.select_entity("fractal", { id: "f2", name: "Citadel", type: "fractal" });
    expect(app.selected_fractal?.name).toBe("Citadel");
    expect(app.card_hand.open).toBe(false);

    controller.pick_up_slot("user");
    expect(app.selected_user?.id).toBe("u1");
    expect(app.card_hand.type).toBe("user");
    expect(app.card_hand.open).toBe(true);
  });
});
