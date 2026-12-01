import * as data_module from "@data";
import { visual_engine } from "@media";
import { execution, session } from "@state";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  capture_story_image,
  create_entity_with_profile,
  generate_closing,
  generate_opening,
  generate_user_draft,
  import_entities,
  parse_entity_profile,
  refine_image_prompt,
  reset_generation_in_flight,
  run_mock,
  sweep_stale_ghosts,
} from "./lifecycle.js";
import * as transport_module from "./transport.js";
import * as turns_module from "./turns.js";

describe("src/engine/lifecycle.js", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    reset_generation_in_flight();
    session.active_ai = { id: "ai-1", name: "Orion", type: "character" };
    session.active_user = { id: "u-1", name: "Glitch", type: "character" };
    session.active_fractal = { id: "f-1", name: "Nova", type: "fractal" };
    session.round = 1;
    session.active_id = "story-1";
    session.feed = [];
    execution.complete();
    execution.set_loading(false);
  });

  describe("refine_image_prompt", () => {
    it("returns empty prompt for invalid input", async () => {
      expect(await refine_image_prompt("")).toEqual({ prompt: "", negative_prompt: "" });
    });

    it("invokes visualizer step for both styled and unstyled drafts", async () => {
      const mock_stream = vi.fn().mockResolvedValue(JSON.stringify({ prompt: "Cinematic neon street", negative_prompt: "blurry" }));
      vi.spyOn(transport_module, "get_transport").mockReturnValue({ stream: mock_stream });

      const styled = await refine_image_prompt("Neon street", "fractal", null, "cinematic");
      const unstyled = await refine_image_prompt("Moody rain alley", "fractal", null, "none");

      expect(mock_stream).toHaveBeenCalledTimes(2);
      expect(styled.prompt).toBe("Cinematic neon street");
      expect(unstyled.prompt).toBe("Cinematic neon street");
    });

    it("returns empty prompt for story_scene when visualizer fails instead of raw prose", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.spyOn(transport_module, "get_transport").mockReturnValue({ stream: vi.fn().mockRejectedValue(new Error("Visualizer offline")) });

      const result = await refine_image_prompt('"You\'re late," a voice rasps.', "story_scene", null, "none");
      expect(result.prompt).toBe("");
    });
  });

  describe("parse_entity_profile", () => {
    it("returns parsed profile JSON and falls back to null on transport error", async () => {
      vi.spyOn(transport_module, "get_transport").mockReturnValue({ stream: vi.fn().mockResolvedValue(JSON.stringify({ eternal_physical: "[BUILD: tall]" })) });
      const parsed = await parse_entity_profile("Tall scout", "character");
      expect(parsed).toEqual({ eternal_physical: "[BUILD: tall]" });

      vi.spyOn(transport_module, "get_transport").mockReturnValue({ stream: vi.fn().mockRejectedValue(new Error("boom")) });
      vi.spyOn(console, "warn").mockImplementation(() => {});
      expect(await parse_entity_profile("Tall scout", "character")).toBeNull();
    });
  });

  describe("generate_opening & generate_closing", () => {
    it("streams prologue, forwards AbortSignal to transport & run_turn, and returns opening outcome", async () => {
      const controller = new AbortController();
      const stream_spy = vi.fn().mockResolvedValue("<think>Setting stage.</think>\nRain lashes the spire.");
      vi.spyOn(transport_module, "get_transport").mockReturnValue({ stream: stream_spy });
      vi.spyOn(session, "log_message").mockResolvedValue({ id: "prologue-1" });
      vi.spyOn(session, "edit_entry").mockResolvedValue(true);
      vi.spyOn(session, "update_attachment").mockResolvedValue(true);
      const run_turn_spy = vi.spyOn(turns_module, "run_turn").mockResolvedValue({ character_turn: { prose: "Orion looks up." } });

      const result = await generate_opening("story-1", { signal: controller.signal });

      expect(stream_spy).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ signal: controller.signal }));
      expect(run_turn_spy).toHaveBeenCalledWith("", { is_opening_turn: true, signal: controller.signal });
      expect(result.character_turn.prose).toBe("Orion looks up.");
      expect(execution.loading).toBe(false);
    });

    it("logs epilogue beat raw-at-rest and locks execution in generate_closing", async () => {
      vi.spyOn(transport_module, "get_transport").mockReturnValue({
        stream: vi.fn().mockResolvedValue("<think>Curtain.</think>\nThe sharp ozone fades as the station powers down."),
      });
      const log_spy = vi.spyOn(session, "log_message").mockResolvedValue({ id: "ep-1" });

      const prose = await generate_closing("story-1", "CONCLUDED");

      expect(prose).toBe("The sharp ozone fades as the station powers down.");
      expect(log_spy).toHaveBeenCalledWith(
        "The sharp ozone fades as the station powers down.",
        "fractal",
        "Nova",
        expect.objectContaining({ meta: expect.objectContaining({ is_epilogue: true, conclusion_status: "CONCLUDED" }) }),
      );
      expect(execution.phase).toBe("locked");
    });
  });

  describe("create_entity_with_profile", () => {
    it("persists entity without running portrait when generate_portrait is false", async () => {
      const upsert_spy = vi.spyOn(data_module.entities, "upsert").mockImplementation(async (e) => ({ ...e, id: "char-99" }));
      vi.spyOn(data_module.stories, "get").mockResolvedValue({ id: "story-1", npc_ids: [] });
      const cast_spy = vi.spyOn(data_module.stories, "update_cast").mockResolvedValue(true);

      const saved = await create_entity_with_profile(
        "character",
        { name: "Kael", eternal_physical: "[BUILD: lean]", eternal_non_physical: "", present_physical: "", present_non_physical: "" },
        { run_sorter: false, generate_portrait: false, story_id: "story-1" },
      );

      expect(upsert_spy).toHaveBeenCalled();
      expect(cast_spy).toHaveBeenCalledWith("story-1", ["char-99"]);
      expect(saved.id).toBe("char-99");
    });
  });

  describe("generate_user_draft", () => {
    it("seeds user input and streams incrementally only after </think> closes", async () => {
      const mock_transport = {
        async stream(_prompt, { onChunk } = {}) {
          onChunk("<think>drafting");
          onChunk(" the beat</think>\n");
          onChunk("First half");
          onChunk(" second half");
          return "<think>drafting the beat</think>\nFirst half second half";
        },
      };

      const on_token = vi.fn();
      const draft = await generate_user_draft("Seed", {
        transport: mock_transport,
        on_token,
        session: { active_user: { name: "Glitch" }, active_ai: { name: "Orion" }, active_fractal: { name: "Nova" }, round: 1 },
        app: {},
        feed: [],
      });

      expect(draft).toBe("First half second half");
      expect(on_token).toHaveBeenCalledTimes(2);
      expect(on_token.mock.calls[0]).toEqual(["First half", true]);
      expect(on_token.mock.calls[1]).toEqual([" second half", false]);
    });
  });

  describe("capture_story_image", () => {
    it("logs placeholder and updates attachment upon generation", async () => {
      vi.spyOn(session, "log_message").mockResolvedValue({ id: "img-1", created_at: Date.now() });
      const update_spy = vi.spyOn(session, "update_attachment").mockResolvedValue();

      await capture_story_image({ subject: "ai", prompt: "A portrait", kind: "story_character" });
      expect(session.log_message).toHaveBeenCalled();
      expect(update_spy).toHaveBeenCalled();
    });
  });

  describe("additional lifecycle helpers", () => {
    it("run_mock executes cleanly", async () => {
      await run_mock("ai");
      expect(execution.busy).toBe(false);
    });

    it("import_entities rejects empty input", async () => {
      await expect(import_entities("")).rejects.toThrow();
    });
  });

  describe("sweep_stale_ghosts", () => {
    it("deletes empty stale placeholders, marks text/prologue stale placeholders failed, and spares in-flight beats", async () => {
      const stale_ts = Date.now() - 200_000;
      const entries = [
        { id: "empty-stale", text: "", created_at: stale_ts, attachments: [{ src: null, metadata: { requested_at: stale_ts } }] },
        { id: "text-stale", text: "Narrative", created_at: stale_ts, attachments: [{ src: null, metadata: { requested_at: stale_ts } }] },
        {
          id: "prologue-stale",
          text: "",
          meta: { is_prologue_image: true },
          created_at: stale_ts,
          attachments: [{ src: null, metadata: { requested_at: stale_ts } }],
        },
        { id: "in-flight", text: "", created_at: stale_ts, attachments: [{ src: null, metadata: { requested_at: stale_ts } }] },
      ];

      vi.spyOn(session, "load_log").mockResolvedValue(entries);
      const delete_spy = vi.spyOn(session, "delete_entry").mockResolvedValue(true);
      const update_spy = vi.spyOn(session, "update_attachment").mockResolvedValue(true);

      let release_generate = () => {};
      const pending_generate = new Promise((resolve) => {
        release_generate = resolve;
      });
      vi.spyOn(transport_module, "get_transport").mockReturnValue({
        stream: vi.fn().mockResolvedValue(JSON.stringify({ prompt: "A portrait", negative_prompt: "" })),
      });
      vi.spyOn(session, "log_message").mockResolvedValue({ id: "in-flight", created_at: stale_ts });
      vi.spyOn(visual_engine, "generate").mockReturnValue(pending_generate);

      const capture_promise = capture_story_image({ subject: "ai", prompt: "A portrait", kind: "story_character" });
      await vi.waitFor(() => expect(visual_engine.generate).toHaveBeenCalled());

      expect(await sweep_stale_ghosts()).toBe(1);
      expect(delete_spy).toHaveBeenCalledWith("empty-stale");
      expect(delete_spy).not.toHaveBeenCalledWith("in-flight");
      expect(update_spy).toHaveBeenCalledWith("text-stale", 0, expect.objectContaining({ src: null, metadata: expect.objectContaining({ failed: true }) }));
      expect(update_spy).toHaveBeenCalledWith("prologue-stale", 0, expect.objectContaining({ src: null, metadata: expect.objectContaining({ failed: true }) }));

      release_generate({ image_url: "data:image/png;base64,OK", seed: 1, metadata: {} });
      await capture_promise;

      expect(await sweep_stale_ghosts()).toBe(0);
    });
  });
});
