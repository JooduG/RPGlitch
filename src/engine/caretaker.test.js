import { beforeEach, describe, expect, it, vi } from "vitest";

const mock_session = {
  active_id: "story-1",
  round: 0,
  back_shot_cursor: 0,
  active_ai: { id: "GLITCH", name: "Glitch" },
  active_user: { id: "ORION", name: "Orion" },
  active_fractal: { id: "NOVA", name: "Nova City" },
  feed: [],
  save_entity: vi.fn().mockResolvedValue(undefined),
  save: vi.fn().mockResolvedValue(undefined),
  log_message: vi.fn().mockResolvedValue(undefined),
  mark_caretaken: vi.fn().mockResolvedValue(undefined),
};

const mock_run_memory_consolidation_step = vi.fn();

const mock_upsert_story_vectors = vi.fn().mockResolvedValue(undefined);
const mock_embedder = { ready: false, get_model_key: () => "mock-model", embed: vi.fn() };
const mock_load_dequantized_vectors = vi.fn().mockResolvedValue(new Map());

vi.mock("@data", () => ({ coerce_numeric_key: (id) => Number(id) || id, upsert_story_vectors: (...args) => mock_upsert_story_vectors(...args) }));

vi.mock("@media", () => ({ embedder: mock_embedder }));

vi.mock("@state", () => ({ session: mock_session }));

vi.mock("./turns.js", () => ({ run_memory_consolidation_step: (...args) => mock_run_memory_consolidation_step(...args) }));

vi.mock("./transport.js", () => ({ get_transport: () => ({ stream: vi.fn() }) }));

vi.mock("./vectors.js", () => ({ load_dequantized_vectors: (...args) => mock_load_dequantized_vectors(...args) }));

const { write_back_turn_state } = await import("./caretaker.js");

function make_round_rows(round) {
  return [
    { id: round * 10 + 1, role: "user", text: `User turn ${round}`, round, character_name: "Orion", meta: {} },
    { id: round * 10 + 2, role: "ai", text: `AI turn ${round}`, round, character_name: "Glitch", meta: {} },
  ];
}

async function flush_background_pass() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("caretaker run_consolidation_pass", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mock_session.active_id = "story-1";
    mock_session.round = 0;
    mock_session.back_shot_cursor = 0;
    mock_session.active_ai = { id: "GLITCH", name: "Glitch" };
    mock_session.active_user = { id: "ORION", name: "Orion" };
    mock_session.active_fractal = { id: "NOVA", name: "Nova City" };
    mock_session.feed = [];
    mock_embedder.ready = false;
    mock_embedder.embed.mockReset();
    mock_load_dequantized_vectors.mockResolvedValue(new Map());
    mock_run_memory_consolidation_step.mockResolvedValue({ target: "AI", parse_succeeded: true, _thought_process: "", fields: {}, brackets: [] });
  });

  it("skips rounds 1-3 with [Caretaker] warnings and leaves back_shot_cursor at 0", async () => {
    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      for (const round of [1, 2, 3]) {
        mock_session.feed.push(...make_round_rows(round));
        await write_back_turn_state({
          ai: mock_session.active_ai,
          user: mock_session.active_user,
          fractal: mock_session.active_fractal,
          round,
          outcome: { character_turn: { prose: `AI prose ${round}` } },
        });
        await flush_background_pass();

        expect(mock_run_memory_consolidation_step).not.toHaveBeenCalled();
        expect(mock_session.back_shot_cursor).toBe(0);
      }

      const caretaker_warnings = warn_spy.mock.calls.filter((call) => String(call[0]).startsWith("[Caretaker]"));
      expect(caretaker_warnings).toHaveLength(3);
    } finally {
      warn_spy.mockRestore();
    }
  });

  it("runs AI at round 4 with round 1 eligible and rotates to USER at round 5", async () => {
    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      mock_session.feed = [...make_round_rows(1), ...make_round_rows(2), ...make_round_rows(3), ...make_round_rows(4)];
      mock_run_memory_consolidation_step.mockResolvedValueOnce({ target: "AI", parse_succeeded: true, _thought_process: "", fields: {}, brackets: [] });

      await write_back_turn_state({
        ai: mock_session.active_ai,
        user: mock_session.active_user,
        fractal: mock_session.active_fractal,
        round: 4,
        outcome: { character_turn: { prose: "AI prose 4" } },
      });
      await flush_background_pass();

      expect(mock_run_memory_consolidation_step).toHaveBeenCalledTimes(1);
      const first_call = mock_run_memory_consolidation_step.mock.calls[0][0];
      expect(first_call.target_entity_key).toBe("AI");
      expect(first_call.history.filter((h) => !h.context_only).map((h) => h.id)).toEqual([11, 12]);
      expect(mock_session.back_shot_cursor).toBe(1);

      mock_session.feed.push(...make_round_rows(5));
      mock_run_memory_consolidation_step.mockResolvedValueOnce({ target: "USER", parse_succeeded: true, _thought_process: "", fields: {}, brackets: [] });

      await write_back_turn_state({
        ai: mock_session.active_ai,
        user: mock_session.active_user,
        fractal: mock_session.active_fractal,
        round: 5,
        outcome: { character_turn: { prose: "AI prose 5" } },
      });
      await flush_background_pass();

      expect(mock_run_memory_consolidation_step).toHaveBeenCalledTimes(2);
      const second_call = mock_run_memory_consolidation_step.mock.calls[1][0];
      expect(second_call.target_entity_key).toBe("USER");
      expect(mock_session.back_shot_cursor).toBe(2);
    } finally {
      warn_spy.mockRestore();
    }
  });

  it("embeds and upserts first caretaker memories when existing vector map is empty", async () => {
    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      mock_embedder.ready = true;
      mock_embedder.embed.mockResolvedValueOnce([new Float32Array([1, 0, 0, 0])]);
      mock_load_dequantized_vectors.mockResolvedValueOnce(new Map());
      mock_session.feed = [...make_round_rows(1), ...make_round_rows(2), ...make_round_rows(3), ...make_round_rows(4)];
      mock_run_memory_consolidation_step.mockResolvedValueOnce({
        target: "AI",
        parse_succeeded: true,
        _thought_process: "",
        fields: { past: "[ROOFTOP_PACT: Swore never to betray each other]" },
        brackets: [],
      });

      await write_back_turn_state({
        ai: mock_session.active_ai,
        user: mock_session.active_user,
        fractal: mock_session.active_fractal,
        round: 4,
        outcome: { character_turn: { prose: "AI prose 4" } },
      });
      await flush_background_pass();

      expect(mock_embedder.embed).toHaveBeenCalledWith(["Swore never to betray each other"]);
      expect(mock_upsert_story_vectors).toHaveBeenCalledTimes(1);
      const upserted = mock_upsert_story_vectors.mock.calls[0][0];
      expect(upserted).toHaveLength(1);
      expect(upserted[0]).toMatchObject({ memory_id: "AI:ROOFTOP_PACT", model_key: "mock-model" });
      expect(upserted[0].vec_i8).toBeInstanceOf(Int8Array);
      expect(upserted[0].scale).toBeGreaterThan(0);
    } finally {
      warn_spy.mockRestore();
    }
  });
});
