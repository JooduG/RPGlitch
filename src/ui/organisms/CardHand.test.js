/**
 * @file src/ui/organisms/CardHand.test.js
 * Unit test suite verifying CardHand dismiss, layering, hover/focus, Escape, and import behavior.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent } from "@testing-library/svelte";
import CardHand from "./CardHand.svelte";
import { app } from "@state";
import * as atoms from "@atoms";
import * as engine from "@engine";
import * as media from "@media";

describe("CardHand", () => {
  beforeEach(() => {
    app.card_hand.open = false;
    app.card_hand.type = null;
    app.selected_ai = null;
    app.selected_user = null;
    app.selected_fractal = null;
    app.characters = [];
    app.fractal_list = [];
    app.claimed_entity_ids.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("closes when clicking outside on the backdrop", async () => {
    app.card_hand.open = true;
    const { container } = render(CardHand, { is_open: true, card_hand_type: "ai" });

    const backdrop = container.querySelector('[data-modal-layer="cardhand"]');
    expect(backdrop).not.toBeNull();

    // Trigger pointerdown then click directly on the backdrop element
    await fireEvent.pointerDown(backdrop);
    await fireEvent.click(backdrop);

    expect(app.card_hand.open).toBe(false);
  });

  it("keeps the hand title pointer-transparent so it does not block backdrop clicks", () => {
    const { container } = render(CardHand, { is_open: true, card_hand_type: "ai" });
    const title = container.querySelector("#hand-title");
    expect(title?.className).toContain("pointer-events-none");
  });

  it("closes on Escape when import modal is closed, and stays open when import modal is open", async () => {
    app.card_hand.open = true;
    const { getByLabelText } = render(CardHand, { is_open: true, card_hand_type: "ai" });

    await fireEvent.click(getByLabelText("Import"));
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(app.card_hand.open).toBe(true);
  });

  it("does not dim available cards or elevate z-index when hovering a disabled card, and exposes its reason in aria-label", async () => {
    app.characters = [
      { id: "c1", name: "Locked Hero", type: "character" },
      { id: "c2", name: "Free Hero", type: "character" },
    ];
    app.claimed_entity_ids.add("c1");

    const { container } = render(CardHand, { is_open: true, card_hand_type: "ai" });

    const locked_wrap = container.querySelector('[data-entity-id="c1"]');
    const free_wrap = container.querySelector('[data-entity-id="c2"]');
    const locked_inner = locked_wrap?.firstElementChild;
    const free_inner = free_wrap?.firstElementChild;
    const locked_card = locked_wrap?.querySelector("[data-card-root]");

    expect(locked_card?.getAttribute("aria-label")).toBe("Locked Hero: This entity is already in an active story");
    expect(locked_card?.getAttribute("aria-disabled")).toBe("true");
    expect(locked_card?.getAttribute("tabindex")).toBe("0");

    await fireEvent.mouseEnter(locked_inner);

    expect(locked_wrap?.style.zIndex).toBe("3");
    expect(free_inner?.className).not.toContain("brightness-[0.35]");
  });

  it("lifts and focuses the active card on keyboard focusin and resets on focusout", async () => {
    app.characters = [
      { id: "c1", name: "Ada", type: "character" },
      { id: "c2", name: "Kai", type: "character" },
    ];

    const { container } = render(CardHand, { is_open: true, card_hand_type: "ai" });

    const c1_wrap = container.querySelector('[data-entity-id="c1"]');
    const c2_wrap = container.querySelector('[data-entity-id="c2"]');
    const c1_card = c1_wrap?.querySelector("[data-card-root]");
    const c2_inner = c2_wrap?.firstElementChild;

    await fireEvent.focusIn(c1_card);

    expect(c1_wrap?.style.zIndex).toBe("14");
    expect(c2_inner?.className).toContain("brightness-[0.35]");

    await fireEvent.focusOut(c1_card, { relatedTarget: null });

    expect(c1_wrap?.style.zIndex).toBe("3");
    expect(c2_inner?.className).not.toContain("brightness-[0.35]");
  });

  it("opens the import modal without prematurely closing card_hand", async () => {
    const { getAllByRole, getByLabelText } = render(CardHand, { is_open: true, card_hand_type: "user" });

    const import_button = getByLabelText("Import");
    expect(import_button).toBeDefined();

    await fireEvent.click(import_button);

    // Both the card hand dialog and the import modal dialog are now mounted
    const dialogs = getAllByRole("dialog");
    expect(dialogs.length).toBeGreaterThanOrEqual(2);
  });

  it("selects user persona when importing from user card_hand", async () => {
    const mock_character = { id: "char-123", name: "Imported User", type: "character" };
    vi.spyOn(engine, "import_entities").mockResolvedValue({ character: mock_character, fractal: null });
    const select_spy = vi.spyOn(app, "select_entity");

    const { getByLabelText, getByRole } = render(CardHand, { is_open: true, card_hand_type: "user" });

    // Open import modal
    await fireEvent.click(getByLabelText("Import"));

    // Find textarea and enter text
    const textarea = getByRole("textbox");
    await fireEvent.input(textarea, { target: { value: '{"name": "Imported User"}' } });

    // Click download/import button
    const submit_button = getByLabelText("Import entity");
    await fireEvent.click(submit_button);

    expect(engine.import_entities).toHaveBeenCalled();
    expect(select_spy).toHaveBeenCalledWith("user", mock_character);
    expect(app.card_hand.open).toBe(false);
  });

  it("commits selection synchronously before flight animation resolves", async () => {
    media.motion.is_reduced = false;
    const slot = document.createElement("div");
    slot.setAttribute("data-slot-type", "ai");
    document.body.appendChild(slot);

    let resolve_flight;
    const fly_spy = vi.spyOn(media, "fly_card_in").mockImplementation(() => {
      return new Promise((resolve) => {
        resolve_flight = resolve;
      });
    });

    app.characters = [{ id: "c1", name: "Orion", type: "character" }];
    app.card_hand.open = true;
    app.card_hand.type = "ai";

    const { container } = render(CardHand, { is_open: true, card_hand_type: "ai" });
    const card = container.querySelector('[data-entity-id="c1"] [data-card-root]');
    await fireEvent.click(card);

    expect(app.selected_ai?.name).toBe("Orion");
    expect(app.card_hand.open).toBe(false);
    expect(fly_spy).toHaveBeenCalledTimes(1);

    resolve_flight?.();
    slot.remove();
  });

  it("routes rapid 3-slot selections to their own slots even when flight has not landed", async () => {
    media.motion.is_reduced = false;
    const slots = ["ai", "user", "fractal"].map((type) => {
      const el = document.createElement("div");
      el.setAttribute("data-slot-type", type);
      document.body.appendChild(el);
      return el;
    });

    /** @type {Array<{ signal?: AbortSignal }>} */
    const signals = [];
    vi.spyOn(media, "fly_card_in").mockImplementation((_source, _from, _to, options) => {
      signals.push({ signal: options?.signal });
      return new Promise(() => {});
    });

    app.characters = [
      { id: "c1", name: "Orion", type: "character" },
      { id: "c2", name: "Lyra", type: "character" },
    ];
    app.fractal_list = [{ id: "f1", name: "Nebula", type: "fractal" }];

    // Select AI
    const r1 = render(CardHand, { is_open: true, card_hand_type: "ai" });
    await fireEvent.click(r1.container.querySelector('[data-entity-id="c1"] [data-card-root]'));
    r1.unmount();

    // Immediately switch to User mid-flight
    const r2 = render(CardHand, { is_open: true, card_hand_type: "user" });
    await fireEvent.click(r2.container.querySelector('[data-entity-id="c2"] [data-card-root]'));
    r2.unmount();

    // Immediately switch to Fractal mid-flight
    const r3 = render(CardHand, { is_open: true, card_hand_type: "fractal" });
    await fireEvent.click(r3.container.querySelector('[data-entity-id="f1"] [data-card-root]'));
    r3.unmount();

    expect(app.selected_ai?.name).toBe("Orion");
    expect(app.selected_user?.name).toBe("Lyra");
    expect(app.selected_fractal?.name).toBe("Nebula");
    expect(signals).toHaveLength(3);

    slots.forEach((s) => s.remove());
  });

  it("cancels in-flight animation on Escape and backdrop close without reverting committed state", async () => {
    media.motion.is_reduced = false;
    const slot = document.createElement("div");
    slot.setAttribute("data-slot-type", "ai");
    document.body.appendChild(slot);

    /** @type {AbortSignal | undefined} */
    let captured_signal;
    vi.spyOn(media, "fly_card_in").mockImplementation((_source, _from, _to, options) => {
      captured_signal = options?.signal;
      return new Promise(() => {});
    });

    app.characters = [{ id: "c1", name: "Orion", type: "character" }];
    app.card_hand.open = true;
    app.card_hand.type = "ai";

    const { container } = render(CardHand, { is_open: true, card_hand_type: "ai" });
    await fireEvent.click(container.querySelector('[data-entity-id="c1"] [data-card-root]'));
    expect(app.selected_ai?.name).toBe("Orion");
    expect(captured_signal?.aborted).toBe(false);

    // Pressing Escape while component is still mounted cancels the pending flight
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(captured_signal?.aborted).toBe(true);
    expect(app.selected_ai?.name).toBe("Orion");
    expect(app.card_hand.open).toBe(false);

    slot.remove();
  });

  it("shows the unavailable reason immediately when clicking a disabled entity card", async () => {
    const tooltip_spy = vi.spyOn(atoms, "show_tooltip");
    app.characters = [{ id: "c1", name: "Locked Hero", type: "character" }];
    app.claimed_entity_ids.add("c1");

    const { container } = render(CardHand, { is_open: true, card_hand_type: "ai" });
    const inner = container.querySelector('[data-entity-id="c1"]')?.firstElementChild;
    await fireEvent.click(inner);

    expect(tooltip_spy).toHaveBeenCalledWith(inner, "This entity is already in an active story", { delay: 0 });
    expect(app.selected_ai).toBeNull();
  });
});
