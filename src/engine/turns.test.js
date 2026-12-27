import { NARRATIVE_STYLES } from "@definitions";
import { describe, expect, it, vi } from "vitest";
import { generate_user_draft } from "./chrono.svelte.js";
import {
  continue_generation_step,
  create_prefill_suppressing_writer,
  resolve_continuation_separator,
  run_generation_step,
  run_image_prompt_step,
  run_memory_consolidation_step,
  run_schema_extraction_step,
} from "./turns.js";

function create_step_fixtures() {
  const entities = {
    AI: {
      id: "ALICE",
      name: "Alice",
      type: "character",
      pov: "first",
      eternal_physical: "[BUILD: tall and athletic]",
      eternal_non_physical: "Analytical cybernetic specialist.",
      present_physical: "[JACKET: worn leather] [POSTURE: alert]",
      present_non_physical: "Guarded vigilance. [@BOB: guarded trust]",
      future: "Infiltrate the mainframe.",
      past: [],
      dynamics: { chaos: 30, intensity: 70, openness: 40, affinity: 20 },
    },
    USER: {
      id: "BOB",
      name: "Bob",
      type: "character",
      pov: "first",
      eternal_physical: "[BUILD: broad shoulders]",
      eternal_non_physical: "Veteran decker.",
      present_physical: "[COAT: dark trench coat]",
      present_non_physical: "Patient. [@ALICE: protective ally]",
      future: "Provide tactical cover.",
      past: [],
      dynamics: { chaos: 20, intensity: 50, openness: 60, affinity: 70 },
    },
    FRACTAL: {
      id: "SECTOR_FOUR",
      name: "Sector Four",
      type: "fractal",
      eternal_physical: "[LANDMARKS: rusted catwalks] [ATMOSPHERE: neon haze]",
      eternal_non_physical: "Degraded industrial district.",
      present_physical: "[WEATHER: acid drizzle]",
      present_non_physical: "Hostile and oppressive.",
      future: "Decay under acid rain.",
      past: [],
      dynamics: { velocity: 50, entropy: 80 },
    },
  };

  const history = [
    { role: "user", text: "We move at dawn." },
    { role: "ai", text: "Alice nods." },
  ];

  return { entities, history };
}

describe("src/engine/turns.js", () => {
  const { entities, history } = create_step_fixtures();

  it("resolve_continuation_separator distinguishes terminal punctuation from inline fragments", () => {
    expect(resolve_continuation_separator("She paused.")).toEqual({ ends_with_terminal: true, separator: "\n\n" });
    expect(resolve_continuation_separator("She reached for")).toEqual({ ends_with_terminal: false, separator: " " });
  });

  it("run_generation_step extracts <think> and preserves full prose", async () => {
    const mock_transport = { stream: async () => "<think>\n(quick thought)\n</think>\nFirst beat sentence. Second beat sentence." };

    const turn = await run_generation_step({ transport: mock_transport, entities: { AI: { name: "Alice" } }, history: [{ text: "Hi" }] });

    expect(turn.think).toBe("(quick thought)");
    expect(turn.prose).toBe("First beat sentence. Second beat sentence.");
  });

  it("run_memory_consolidation_step parses brackets across quadrants and rejects pre-aborted signals", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(run_memory_consolidation_step({ transport: { stream: vi.fn() }, round: 1, entities, history, signal: controller.signal })).rejects.toThrow(
      "Stream aborted by user.",
    );

    const mock_transport = {
      async stream() {
        return `<think>
Delta: Infiltrated perimeter, found lockpick.
</think>
{
  "eternal_physical": "",
  "eternal_non_physical": "",
  "present_physical": "[INVENTORY: rusted lockpick]",
  "present_non_physical": "[MOOD: vigilant]",
  "future": "[GOAL: breach security hub]",
  "past": "[FACT: heard strange frequency on radio | w: 8]"
}`;
      },
    };

    const result = await run_memory_consolidation_step({ transport: mock_transport, round: 1, entities, history });

    expect(result.target).toBe("AI");
    expect(result.parse_succeeded).toBe(true);
    expect(result.fields.present_physical).toContain("[INVENTORY:");
    expect(result.fields.present_non_physical).toContain("[MOOD:");
    expect(result.fields.future).toContain("[GOAL:");
    expect(result.fields.past).toContain("w: 8");
    expect(result.brackets).toHaveLength(4);
  });

  it("continue_generation_step fuses a single continuation without a fallback call", async () => {
    const calls = [];
    const existing_prose = "First paragraph.\n\nSecond paragraph.";
    const mock_transport = {
      async stream(prompt, options = {}) {
        calls.push({ prompt, startWith: options.startWith });
        return `${options.startWith}Third paragraph.`;
      },
    };

    const result = await continue_generation_step({
      transport: mock_transport,
      round: 1,
      entities,
      history,
      target_prose: existing_prose,
      target_think: "Original thought.",
    });

    expect(calls).toHaveLength(1);
    expect(result.continuation_prose).toBe("Third paragraph.");
    expect(result.prose).toBe(`${existing_prose}\n\nThird paragraph.`);
  });

  it("continue_generation_step does not retry on 0-token EOS", async () => {
    const calls = [];
    const existing_prose = "First paragraph.\n\nSecond paragraph.";
    const mock_transport = {
      async stream(prompt, options = {}) {
        calls.push({ prompt, startWith: options.startWith });
        return options.startWith;
      },
    };

    const result = await continue_generation_step({
      transport: mock_transport,
      round: 1,
      entities,
      history,
      target_prose: existing_prose,
      target_think: "Original thought.",
    });

    expect(calls).toHaveLength(1);
    expect(result.continuation_prose).toBe("");
    expect(result.prose).toBe(existing_prose);
  });

  it("run_image_prompt_step strips @ handles and brackets from diffusion output", async () => {
    const mock_transport = {
      async stream() {
        return JSON.stringify({ _thought_process: "Framing alley.", prompt: "Neon alley, @ALICE [in shadow] {rain}", extra_ignored_field: "ignored" });
      },
    };

    const result = await run_image_prompt_step({ transport: mock_transport, round: 1, entities, image_prompt: "Neon alley" });

    expect(result.prompt).toBe("Neon alley, ALICE in shadow rain");
    expect(result._thought_process).toBe("Framing alley.");
    expect(Object.keys(result).sort()).toEqual(["_thought_process", "prompt", "raw"]);
  });

  it("run_schema_extraction_step extracts structured profile JSON", async () => {
    const mock_transport = {
      async stream() {
        return JSON.stringify({ eternal_physical: "[BUILD: wiry]", present_non_physical: "[MOOD: calm]" });
      },
    };

    const result = await run_schema_extraction_step({ transport: mock_transport, input_data: "Wiry scout", type: "character" });

    expect(result).toEqual({ eternal_physical: "[BUILD: wiry]", present_non_physical: "[MOOD: calm]" });
  });

  it("generate_user_draft forwards active_story.narrative_style and omits it when default or unset", async () => {
    const sample_style_key = Object.keys(NARRATIVE_STYLES).find((key) => key !== "default");
    expect(sample_style_key).toBeTruthy();

    const prompts = [];
    const mock_transport = {
      async stream(prompt) {
        prompts.push(prompt);
        return "<think>plan</think>\nDraft line.";
      },
    };

    const base_session = { round: 2, active_user: entities.USER, active_ai: entities.AI, active_fractal: entities.FRACTAL };

    const draft = await generate_user_draft("", {
      transport: mock_transport,
      session: { ...base_session, active_story: { narrative_style: sample_style_key } },
      feed: [],
    });
    expect(draft).toBe("Draft line.");
    expect(prompts[0]).toContain(`<NARRATIVE_STYLE id="${sample_style_key.toUpperCase()}"`);

    await generate_user_draft("", { transport: mock_transport, session: { ...base_session, active_story: { narrative_style: "default" } }, feed: [] });
    expect(prompts[1]).not.toContain("<NARRATIVE_STYLE");

    await generate_user_draft("", { transport: mock_transport, session: { ...base_session, active_story: { narrative_style: null } }, feed: [] });
    expect(prompts[2]).not.toContain("<NARRATIVE_STYLE");
  });
});

describe("create_prefill_suppressing_writer", () => {
  it("strips leading prefill echo without dropping subsequent matching substrings or post-</think> chars", () => {
    const writer = create_prefill_suppressing_writer({ prose: "Yes.", strip_think: false });
    expect(writer("Yes. And then")).toBe("And then");
    expect(writer("Yes. Indeed.")).toBe("Yes. Indeed.");

    const think_writer = create_prefill_suppressing_writer({ strip_think: true });
    expect(think_writer("Hello ")).toBe("Hello ");
    expect(think_writer("<think>thought</think>World!")).toBe("World!");
  });

  it("suppresses a prefill echo split across chunks without eating divergent prose", () => {
    const writer = create_prefill_suppressing_writer({ prose: "The door creaked open slowly", strip_think: true });
    expect(writer("The door creaked")).toBe("");
    expect(writer(" open slowly and she stepped in")).toBe("and she stepped in");

    const divergent = create_prefill_suppressing_writer({ prose: "The door creaked open slowly", strip_think: true });
    expect(divergent("The door creaked")).toBe("");
    expect(divergent(" shut loudly.")).toBe("The door creaked shut loudly.");
  });
});
