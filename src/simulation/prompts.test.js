import { describe, expect, it, vi } from "vitest";
import { compile_prompt, fetch_image_prompt_parts, PURPOSE_CORES, resolve_image_resolution } from "./prompts.js";

function assert_balanced_xml_and_hygiene(prompt) {
  expect(typeof prompt).toBe("string");
  const trimmed = prompt.trim();
  expect(trimmed.startsWith("<SYSTEM")).toBe(true);
  expect(trimmed.endsWith("</SYSTEM>")).toBe(true);
  expect(prompt).not.toMatch(/\{\{([a-zA-Z0-9_-]+)\}\}/);

  const tag_regex = /<\/?([A-Za-z0-9_-]+)(?:\s+[^>]*)?\/?>/g;
  const stack = [];
  let match;
  while ((match = tag_regex.exec(prompt)) !== null) {
    const raw = match[0];
    const name = match[1];
    if (raw.endsWith("/>")) continue;
    if (raw.startsWith("</")) {
      expect(stack.pop()).toBe(name);
    } else {
      stack.push(name);
    }
  }
  expect(stack).toEqual([]);
}

describe("compile_prompt", () => {
  const entities = {
    AI: { id: "A", name: "Al", type: "character", dynamics: {} },
    USER: { id: "U", name: "Us", type: "character", dynamics: {} },
    FRACTAL: { id: "F", name: "Wo", type: "fractal", dynamics: {} },
  };
  it("compiles all cores to a closed, balanced envelope", () => {
    for (const core of ["director", "character", "caretaker", "visualizer"]) {
      const compiled = compile_prompt({ core, round: 1, entities, history: [] });
      expect(compiled).toContain("</SYSTEM>");
      assert_balanced_xml_and_hygiene(compiled);
    }
  });
  it("wires RAG memories from entity past fields", () => {
    const with_past = { ...entities, AI: { ...entities.AI, past: "[EVENT: the gate fell | is_origin]" } };
    const compiled = compile_prompt({ core: "character", round: 1, entities: with_past, history: [] });
    expect(compiled).toContain("MEMORIES");
  });
  it("uppercases unknown cores into the CHARACTER fallback (still returns)", () => {
    const compiled = compile_prompt({ core: "nope", round: 1, entities, history: [] });
    expect(compiled).toContain("</SYSTEM>");
    assert_balanced_xml_and_hygiene(compiled);
  });
  it("honors task_options.target_name when entities is empty", () => {
    const compiled = compile_prompt({
      core: "CARETAKER",
      round: 1,
      entities: {},
      task_options: { target_name: "New Character", target_type: "character", input_data: "wary scout" },
    });
    expect(compiled).toContain('target entity "New Character"');
  });
  it("strips | hide non_physical brackets from COUNTERPART across the Epistemic Wall", () => {
    const guarded = {
      ...entities,
      AI: { ...entities.AI, present_non_physical: "[SECRET_AI: own hidden thought | hide]" },
      USER: {
        ...entities.USER,
        eternal_non_physical: "[WOUND: hidden user trauma | hide]",
        present_non_physical: "[PLOT: betray @A | hide], [MOOD: calm | show]",
      },
    };
    const compiled = compile_prompt({ core: "character", round: 1, entities: guarded, history: [] });
    expect(compiled).toContain("own hidden thought");
    expect(compiled).not.toContain("hidden user trauma");
    expect(compiled).not.toContain("betray @A");
    expect(compiled).toContain("[MOOD: calm]");
  });
  it("preserves memory bracket keys in <MEMORIES> and injects active cast @IDs for CARETAKER", () => {
    const with_past = { ...entities, AI: { ...entities.AI, past: "[BREACH: infiltrated @F | show]" } };
    const char_prompt = compile_prompt({ core: "character", round: 1, entities: with_past, history: [] });
    expect(char_prompt).toContain("[BREACH: infiltrated @F]");
    const caretaker_prompt = compile_prompt({ core: "caretaker", round: 1, entities: with_past, history: [] });
    expect(caretaker_prompt).toContain("Active cast @IDs: @A (Al), @U (Us), @F (Wo).");
  });
  it("strips | hide entries from USER.past in <MEMORIES> and omits <MEMORIES> for VISUALIZER", () => {
    const with_secret_past = {
      ...entities,
      AI: { ...entities.AI, past: "[OATH: sworn to @F | show]" },
      USER: { ...entities.USER, past: "[TRAUMA: secret betrayal | hide], [HOME: northern spire | show]" },
    };
    const char_prompt = compile_prompt({ core: "character", round: 1, entities: with_secret_past, history: [] });
    expect(char_prompt).toContain("[OATH: sworn to @F]");
    expect(char_prompt).toContain("[HOME: northern spire]");
    expect(char_prompt).not.toContain("secret betrayal");
    const vis_prompt = compile_prompt({ core: "visualizer", round: 1, entities: with_secret_past, history: [] });
    expect(vis_prompt).not.toContain("<MEMORIES>");
  });
  it("shares a byte-identical Block 1 prefix (<SYSTEM> + <AXIOMATIC_CONSTITUTION> + <PROTOCOLS>) across all cores and scopes identity/dialogue rules to <TASK>", () => {
    const prompts = ["director", "character", "caretaker", "visualizer"].map((core) => compile_prompt({ core, round: 1, entities, history: [] }));
    const block1_end = "</PROTOCOLS>";
    const prefixes = prompts.map((p) => p.slice(0, p.indexOf(block1_end) + block1_end.length));

    for (const prefix of prefixes) {
      expect(prefix).toContain("<AXIOMATIC_CONSTITUTION>");
      expect(prefix).toContain("<PROTOCOLS>");
      expect(prefix).toContain("Recency Precedence");
      expect(prefix).toBe(prefixes[0]);
    }

    expect(prompts[0]).toContain('<TASK round="1" identity="director">');
    expect(prompts[1]).toContain('<TASK round="1" identity="character">');
    expect(prompts[1]).toContain("Spoken Dialogue");
    expect(prompts[1]).toContain("Notation & Choice");
    expect(prompts[0]).not.toContain("Spoken Dialogue");
    expect(prompts[2]).not.toContain("Notation & Choice");
  });

  it("detoxes non-user <ROUND> entries in <RECENT> while preserving user beats", () => {
    const history = [
      { role: "user", text: "She murmured something about ozone.", round: 1 },
      { role: "ai", text: "The air tastes of ozone as she murmured.", round: 1 },
    ];
    const compiled = compile_prompt({ core: "character", round: 2, entities, history });
    const recent = compiled.match(/<RECENT[\s\S]*?<\/RECENT>/)?.[0] || "";
    expect(recent).toContain("She murmured something about ozone.");
    expect(recent).not.toContain("air tastes of ozone");
  });
});

describe("purpose cores + optics", () => {
  it("exposes all four cores", () => {
    for (const core of ["DIRECTOR", "CHARACTER", "CARETAKER", "VISUALIZER"]) expect(PURPOSE_CORES[core]).toBeTruthy();
  });

  it("fetch_image_prompt_parts concatenates visual_style cues, signature_color, and filtered physical fields", () => {
    const traits = fetch_image_prompt_parts({
      eternal_physical: "[HAIR: auburn], [SECRET: scar | hide]",
      present_physical: "[SHIRT: bare], [INVENTORY: silver key]",
      visual_style: "noir",
      signature_color: "Red",
    });
    expect(traits.prompt).toContain("silver gelatin theatrical print");
    expect(traits.prompt).toContain("[SIGNATURE_COLOR: Red oklch(");
    expect(traits.prompt).toContain("[HAIR: auburn]");
    expect(traits.prompt).toContain("[SHIRT: bare]");
    expect(traits.prompt).not.toContain("scar");
    expect(traits.prompt).not.toContain("silver key");
    expect(traits.negative_prompt).toBeTruthy();
  });

  it("resolve_image_resolution resolves dimensions across objects, strings, and fallbacks", () => {
    expect(resolve_image_resolution("story_scene")).toEqual({ width: 768, height: 512 });
    expect(resolve_image_resolution("fractal")).toEqual({ width: 768, height: 512 });
    expect(resolve_image_resolution("character")).toEqual({ width: 512, height: 768 });
    expect(resolve_image_resolution({ mode: "solo_entity" })).toEqual({ width: 512, height: 768 });
    expect(resolve_image_resolution({ src: null, metadata: { mode: "story_scene" } })).toEqual({ width: 768, height: 512 });
    expect(resolve_image_resolution("landscape")).toEqual({ width: 768, height: 512 });
    expect(resolve_image_resolution("small_square")).toEqual({ width: 512, height: 512 });
    expect(resolve_image_resolution(null, "story_scene")).toEqual({ width: 768, height: 512 });
  });

  it("does not duplicate fractal.eternal traits into <MEMORIES> and anchors CARETAKER with empty JSON template", () => {
    const prompt = compile_prompt({
      core: "CHARACTER",
      round: 1,
      entities: {
        AI: { id: "orion", name: "Orion" },
        FRACTAL: {
          id: "nova",
          name: "Nova City",
          eternal_physical: "[TERRAIN: vertical neon city]",
          eternal_non_physical: "[CORE: sovereign sanctuary]",
          past: "[FOUNDING: built decades ago]",
        },
      },
    });
    const memories_section = prompt.match(/<MEMORIES>[\s\S]*?<\/MEMORIES>/)?.[0] || "";
    expect(memories_section).toContain("built decades ago");
    expect(memories_section).not.toContain("vertical neon city");
    expect(memories_section).not.toContain("sovereign sanctuary");

    expect(PURPOSE_CORES.CARETAKER.start_with()).toContain("Delta check:");
    const caretaker_prompt = compile_prompt({ core: "CARETAKER", round: 1, entities: { AI: { id: "orion", name: "Orion" } } });
    expect(caretaker_prompt).toContain('"eternal_physical": ""');
    expect(caretaker_prompt).toContain('"past": ""');
  });

  it("enforces COUNTERPART thought/action sovereignty, unified JSON guard, and KV-cache prefix stability", () => {
    const r1 = compile_prompt({ core: "CHARACTER", round: 1, entities: { AI: { id: "ORION", name: "Orion" } } });
    const r2 = compile_prompt({ core: "CHARACTER", round: 2, entities: { AI: { id: "ORION", name: "Orion" } } });

    expect(r1).toContain("never speak, act, think, or attribute internal states");
    expect(r1).toContain("COUNTERPART");

    const prefix_end = "</PROTOCOLS>";
    expect(r1.slice(0, r1.indexOf(prefix_end) + prefix_end.length)).toBe(r2.slice(0, r2.indexOf(prefix_end) + prefix_end.length));

    for (const core of ["DIRECTOR", "CARETAKER", "VISUALIZER"]) {
      const compiled = compile_prompt({ core, round: 1, entities: { AI: { id: "ORION", name: "Orion" } } });
      expect(compiled).toContain("Output strict JSON starting with { and ending with }");
    }
  });

  it("renders all passed history entries without the old 8-entry cap and dynamically budgets MEMORIES", () => {
    const history = Array.from({ length: 10 }, (_, i) => ({ role: i % 2 === 0 ? "user" : "ai", text: `Turn ${i + 1}`, round: i + 1 }));
    const compiled = compile_prompt({ core: "CHARACTER", round: 11, entities: { AI: { id: "ORION", name: "Orion" } }, history });
    expect(compiled).toContain('<RECENT count="10">');
    expect(compiled).toContain("Turn 1");
    expect(compiled).toContain("Turn 10");
  });

  it("omits MEMORIES and logs a warning when guaranteed context exceeds the dynamic token limit", () => {
    const original_generate_text = globalThis.window?.generateText;
    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    if (globalThis.window) {
      globalThis.window.generateText = () => ({ idealMaxContextTokens: 200 });
    }
    try {
      const compiled = compile_prompt({
        core: "CHARACTER",
        round: 1,
        entities: { AI: { id: "ORION", name: "Orion", past: "[MEM1: Ancient memory that should be dropped]" } },
        history: [{ role: "user", text: "Hello", round: 1 }],
      });
      expect(compiled).not.toContain("<MEMORIES>");
      expect(warn_spy).toHaveBeenCalledWith(expect.stringContaining("[Prompts] Guaranteed context"));
    } finally {
      warn_spy.mockRestore();
      if (globalThis.window) {
        if (original_generate_text === undefined) delete globalThis.window.generateText;
        else globalThis.window.generateText = original_generate_text;
      }
    }
  });

  it("includes Caretaker continuity/transition/user-agency directives and renders context_only rounds", () => {
    const compiled = compile_prompt({
      core: "CARETAKER",
      round: 5,
      entities: { AI: { id: "ORION", name: "Orion" } },
      history: [
        { role: "user", text: "Old action", round: 1 },
        { role: "ai", text: "Recent context", round: 4, context_only: true },
      ],
    });
    expect(compiled).toContain("Continuity & Signal Rules");
    expect(compiled).toContain("before-and-after transitions");
    expect(compiled).toContain("silence is not proof of resolution");
    expect(compiled).toContain("never extrapolate unstated internal states");
    expect(compiled).toContain('context_only="true">Recent context</ROUND>');
  });
});
