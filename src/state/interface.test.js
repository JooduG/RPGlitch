import { beforeEach, describe, expect, it } from "vitest";
import { app, InterfaceStore } from "./interface.svelte.js";

const AI_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const FRACTAL_ID = "33333333-3333-4333-8333-333333333333";

function entity(id, handle, name, type) {
  return { id, handle, name, type };
}

describe("InterfaceStore (app)", () => {
  beforeEach(() => {
    app.selected_ai = null;
    app.selected_user = null;
    app.selected_fractal = null;
    app.claimed_entity_ids.clear();
    app.view = "storyboard";
    app.ghostwrite_request = 0;
  });

  it("exports a singleton app instance with clean default state", () => {
    expect(app).toBeInstanceOf(InterfaceStore);
    expect(app.view).toBe("storyboard");
    expect(app.settings).toEqual({ auto_scroll: true, dev_mode: false, dev_grid_visible: false, motion_preference: "system" });
  });

  it("selects storyboard slots by stable UUID id and preserves handles (F65)", () => {
    app.select_entity("ai", entity(AI_ID, "ORION", "Orion", "character"));
    app.select_entity("user", entity(USER_ID, "GLITCH", "You", "character"));
    app.select_entity("fractal", entity(FRACTAL_ID, "NOVA_CITY", "Nova City", "fractal"));

    expect(app.selected_ai?.id).toBe(AI_ID);
    expect(app.selected_ai?.handle).toBe("ORION");
    expect(app.selected_user?.id).toBe(USER_ID);
    expect(app.selected_fractal?.id).toBe(FRACTAL_ID);

    app.claimed_entity_ids.add(AI_ID);
    app.clean_claimed_selections();

    expect(app.selected_ai).toBeNull();
    expect(app.selected_user?.id).toBe(USER_ID);
  });
});
