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

  it("persists last_image_beat_round across sync and patches entry telemetry metadata", async () => {
    const story_id = await seed_story(2);
    await session.set_active(String(story_id));

    session.last_image_beat_round = 5;
    await session.save();
    await session.sync(String(story_id));
    expect(session.last_image_beat_round).toBe(5);

    const written = await session.log_message("Hello", "ai", "Silas", { meta: { telemetry: { hygiene: { ok: true }, physics: null, image_beat: null } } });
    await session.patch_entry_meta(written.id, { telemetry: { physics: { tension: 0.8 }, image_beat: { active: true, tier: "story_scene" } } });

    const updated = session.feed.find((e) => String(e.id) === String(written.id));
    expect(updated?.meta?.telemetry?.hygiene).toEqual({ ok: true });
    expect(updated?.meta?.telemetry?.physics).toEqual({ tension: 0.8 });
    expect(updated?.meta?.telemetry?.image_beat).toEqual({ active: true, tier: "story_scene" });
  });
});
