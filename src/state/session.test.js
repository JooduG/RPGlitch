import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clear_round_checkpoint, db, load_round_checkpoint, save_round_checkpoint, set_active_session_id } from "@data";
import { app } from "./interface.svelte.js";
import { session } from "./session.svelte.js";

const AI_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const FRACTAL_ID = "33333333-3333-4333-8333-333333333333";

function base_entity(id, name, type, extra = {}) {
  return {
    id,
    name,
    type,
    eternal_physical: "",
    eternal_non_physical: "",
    present_physical: "",
    present_non_physical: "",
    past: "",
    future: "",
    dynamics: type === "fractal" ? { velocity: 50, entropy: 50 } : { chaos: 50, intensity: 50, openness: 50, affinity: 50 },
    ...extra,
  };
}

async function clear_all_tables() {
  await Promise.all([db.simulation_log.clear(), db.stories.clear(), db.entities.clear(), db.kv_settings.clear()]);
}

describe("SessionStore (session)", () => {
  beforeEach(async () => {
    clear_round_checkpoint();
    await clear_all_tables();
    await session.clear_active();
    session.reset_for_testing();
    app.selected_ai = null;
    app.selected_user = null;
    app.selected_fractal = null;
  });

  afterEach(() => {
    session.teardown_effects();
    clear_round_checkpoint();
    vi.restoreAllMocks();
  });

  async function seed_story(round = 3) {
    await db.entities.put(base_entity(USER_ID, "You", "character"));
    await db.entities.put(base_entity(AI_ID, "Silas", "character"));
    await db.entities.put(base_entity(FRACTAL_ID, "Nova City", "fractal"));
    return await db.stories.add({
      title: "Chronicles of Silas & You in Nova City",
      ai_id: AI_ID,
      user_id: USER_ID,
      fractal_id: FRACTAL_ID,
      round,
      created_at: Date.now(),
      updated_at: Date.now(),
    });
  }

  it("set_active / clear_active syncs session, feed, and pointer without boot hooks", async () => {
    const story_id = await seed_story(2);
    await session.set_active(String(story_id));

    expect(session.active_id).toBe(String(story_id));
    expect(session.active_story?.title).toBe("Chronicles of Silas & You in Nova City");
    expect(session.active_ai?.name).toBe("Silas");
    expect(app.story_title).toBe("Chronicles of Silas & You in Nova City");

    await session.clear_active();
    expect(session.active_id).toBeNull();
    expect(session.feed).toEqual([]);
  });

  it("sync() does not overwrite draft storyboard selections (app.selected_*)", async () => {
    const draft_ai = base_entity(AI_ID, "Draft AI", "character");
    app.selected_ai = draft_ai;

    const story_id = await seed_story(4);
    await session.sync(String(story_id));

    expect(session.active_ai?.id).toBe(AI_ID);
    expect(app.selected_ai).toEqual(draft_ai);
  });

  it("restores the active story and applies a newer round override", async () => {
    const story_id = await seed_story(3);
    await set_active_session_id(String(story_id));
    save_round_checkpoint(9);

    await session.sync();

    expect(session.active_id).toBe(String(story_id));
    expect(session.round).toBe(9);
    expect(load_round_checkpoint()).toBeNull();
  });

  it("logs, edits, and deletes entries and attachments in DB and feed", async () => {
    const story_id = await seed_story(1);
    await session.set_active(String(story_id));

    const written = await session.log_message("Before", "ai", "Silas", { attachments: [{ src: "data:x", metadata: {} }] });
    expect(session.feed.some((e) => String(e.id) === String(written.id))).toBe(true);

    await session.edit_entry(written.id, "After");
    expect(session.feed.find((e) => String(e.id) === String(written.id))?.text).toBe("After");

    await session.delete_attachment(written.id, 0);
    expect(session.feed.find((e) => String(e.id) === String(written.id))?.attachments).toEqual([]);

    await session.delete_entry(written.id);
    expect(session.feed.find((e) => String(e.id) === String(written.id))).toBeUndefined();
  });

  it("rolls the round counter back to the newest persisted entry after deleting the newest turn", async () => {
    const story_id = await seed_story(5);
    await session.set_active(String(story_id));

    const first = await session.log_message("First", "user", "You", { round: 3 });
    const second = await session.log_message("Second", "user", "You", { round: 4 });
    session.round = 4;

    await session.delete_entry(second.id);
    expect(session.round).toBe(3);

    await session.delete_entry(first.id);
    expect(session.round).toBe(0);
  });

  it("patches entry telemetry metadata without clobbering existing fields", async () => {
    const story_id = await seed_story(2);
    await session.set_active(String(story_id));

    const written = await session.log_message("Hello", "ai", "Silas", { meta: { telemetry: { physics: { step_distance: 0.2, flags: [] } } } });
    await session.patch_entry_meta(written.id, { telemetry: { post_physics: { step_distance: 0.05, flags: [] } } });

    const updated = session.feed.find((e) => String(e.id) === String(written.id));
    expect(updated?.meta?.telemetry?.physics).toEqual({ step_distance: 0.2, flags: [] });
    expect(updated?.meta?.telemetry?.post_physics).toEqual({ step_distance: 0.05, flags: [] });
  });

  it("scopes story_only save_entity writes to story.entity_snapshots without polluting db.entities", async () => {
    const story_a = await seed_story(1);
    await session.set_active(String(story_a));

    const updated_ai = { ...session.active_ai, past: "[EVENT_1: Silas kissed her desperately]" };
    await session.save_entity(updated_ai, { story_only: true });

    const global_ai = await db.entities.get(AI_ID);
    expect(global_ai.past).toBe("");

    const saved_story_a = await db.stories.get(story_a);
    expect(saved_story_a.entity_snapshots.ai.past).toBe("[EVENT_1: Silas kissed her desperately]");

    const story_b = await db.stories.add({
      title: "Fresh Story B",
      ai_id: AI_ID,
      user_id: USER_ID,
      fractal_id: FRACTAL_ID,
      entity_snapshots: {
        ai: base_entity(AI_ID, "Silas", "character"),
        user: base_entity(USER_ID, "You", "character"),
        fractal: base_entity(FRACTAL_ID, "Nova City", "fractal"),
      },
      round: 0,
      created_at: Date.now(),
      updated_at: Date.now(),
    });
    await session.sync(String(story_b));
    expect(session.active_ai.past).toBe("");
  });

  it("merges parallel trio save_entity calls atomically without DataCloneError or clobbering", async () => {
    const story_id = await seed_story(2);
    await session.set_active(String(story_id));

    await Promise.all([
      session.save_entity({ ...session.active_ai, past: "[A: ai event]" }, { story_only: true }),
      session.save_entity({ ...session.active_user, past: "[U: user event]" }, { story_only: true }),
      session.save_entity({ ...session.active_fractal, past: "[F: fractal event]" }, { story_only: true }),
    ]);

    const saved = await db.stories.get(story_id);
    expect(saved.entity_snapshots.ai.past).toBe("[A: ai event]");
    expect(saved.entity_snapshots.user.past).toBe("[U: user event]");
    expect(saved.entity_snapshots.fractal.past).toBe("[F: fractal event]");
  });
});
