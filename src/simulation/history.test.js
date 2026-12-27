import { describe, expect, it } from "vitest";
import {
  canonicalize_role,
  decompose_story_title,
  filter_narrative_messages,
  is_empty_narrative_message,
  is_telemetry_meta,
  normalize_history_beat,
  select_caretaker_history,
} from "./history.js";

describe("canonicalize_role", () => {
  it("maps model/assistant to ai", () => {
    expect(canonicalize_role("model")).toBe("ai");
    expect(canonicalize_role("assistant")).toBe("ai");
  });
  it("maps user_persona to user", () => {
    expect(canonicalize_role("user_persona")).toBe("user");
  });
});

describe("history filters", () => {
  it("drops empty narrative messages", () => {
    expect(is_empty_narrative_message("   ", { attachments: [], meta: {} })).toBe(true);
    expect(is_empty_narrative_message("hello", { attachments: [], meta: {} })).toBe(false);
    expect(is_empty_narrative_message(null)).toBe(true);
    expect(is_empty_narrative_message(undefined)).toBe(true);
  });
  it("detects telemetry meta", () => {
    expect(is_telemetry_meta({ type: "STORY_START" })).toBe(true);
    expect(is_telemetry_meta({ type: "CONTINUUM_FORMATION" })).toBe(true);
    expect(is_telemetry_meta({ type: "VECTOR_RESOLUTION" })).toBe(false);
    expect(is_telemetry_meta({ type: "MEMORY_FORMATION" })).toBe(false);
    expect(is_telemetry_meta({})).toBe(false);
  });
  it("filter_narrative_messages drops system rows", () => {
    const out = filter_narrative_messages([
      { role: "system", content: "x" },
      { role: "ai_character", content: "y" },
    ]);
    expect(out).toHaveLength(1);
  });
});

describe("filter_narrative_messages", () => {
  it("filters out system messages", () => {
    const messages = [
      { role: "system", text: "Story Started" },
      { role: "user", text: "Look out" },
      { role: "assistant", text: "I see it", character_name: "Iris" },
    ];

    expect(filter_narrative_messages(messages)).toEqual([
      { role: "user", text: "Look out" },
      { role: "assistant", text: "I see it", character_name: "Iris" },
    ]);
  });

  it("filters out empty string entries without prologue/epilogue flags", () => {
    const messages = [
      { role: "fractal", text: "", character_name: "World" },
      { role: "fractal", text: "   ", character_name: "World" },
      { role: "fractal", text: "", meta: { is_prologue: true }, character_name: "World" },
      { role: "assistant", text: "Valid dialogue", character_name: "Iris" },
    ];

    expect(filter_narrative_messages(messages)).toEqual([
      { role: "fractal", text: "", meta: { is_prologue: true }, character_name: "World" },
      { role: "assistant", text: "Valid dialogue", character_name: "Iris" },
    ]);
  });

  it("handles null or non-array inputs safely", () => {
    expect(filter_narrative_messages(null)).toEqual([]);
    expect(filter_narrative_messages(undefined)).toEqual([]);
  });
});

describe("decompose_story_title", () => {
  it("decomposes standard title into colored entity segments", () => {
    const entities = {
      ai: { name: "Glitch" },
      user: { name: "Orion" },
      fractal: { name: "Nova City" },
      get_color: (e) =>
        e.name === "Glitch" ? "#00ffcc"
        : e.name === "Orion" ? "#ff66cc"
        : "#6699ff",
    };
    const title = "Chronicles of Glitch & Orion in Nova City";
    const parts = decompose_story_title(title, entities);
    expect(parts).toEqual([
      { text: "Chronicles of " },
      { text: "Glitch", color: "#00ffcc" },
      { text: " & " },
      { text: "Orion", color: "#ff66cc" },
      { text: " in " },
      { text: "Nova City", color: "#6699ff" },
    ]);
  });

  it("handles custom arbitrary titles gracefully", () => {
    const title = "Custom Dark Fantasy Epic";
    const parts = decompose_story_title(title, {});
    expect(parts).toEqual([{ text: "Custom Dark Fantasy Epic" }]);
  });

  it("handles null or empty title gracefully", () => {
    expect(decompose_story_title(null)).toEqual([{ text: "" }]);
    expect(decompose_story_title("")).toEqual([{ text: "" }]);
  });

  it("does not match entity names inside larger words", () => {
    const parts = decompose_story_title("The Beastly Tales of Nova City", { ai: { name: "Beast" }, fractal: { name: "Nova City" }, get_color: () => "c" });
    expect(parts).toEqual([{ text: "The Beastly Tales of " }, { text: "Nova City", color: "c" }]);
  });

  it("prefers the longer name when matches share a start", () => {
    const parts = decompose_story_title("Nova City Journey", { ai: { name: "Nova" }, fractal: { name: "Nova City" }, get_color: (entity) => entity.name });
    expect(parts).toEqual([{ text: "Nova City", color: "Nova City" }, { text: " Journey" }]);
  });
});

const row = (round, text, id) => ({ id, round, role: "user", origin: "Hank", text, caretaken: [] });
const big = (round, id, n = 335) => row(round, "x".repeat(n), id);

describe("select_caretaker_history backlog cap (bug #6)", () => {
  it("passes short histories through untouched", () => {
    const h = [big(1, "a"), big(2, "b"), big(3, "c"), big(4, "d")];
    const out = select_caretaker_history(h, { target: "AI", current_round: 5 });
    // cutoff 5-3=2: rounds 3,4 are context; 1,2 eligible (~200 tokens < default 1500).
    expect(out.filter((r) => !r.context_only).map((r) => r.id)).toEqual(["a", "b"]);
    expect(out.filter((r) => r.context_only).map((r) => r.id)).toEqual(["c", "d"]);
  });

  it("caps eligible rows oldest-first by token budget", () => {
    const h = [];
    for (let r = 1; r <= 14; r++) h.push(big(r, "id" + r)); // 14 x ~100 tokens
    const out = select_caretaker_history(h, { target: "AI", current_round: 15, history_budget_tokens: 250 });
    // cutoff 12: rounds 13,14 context; rounds 1..12 eligible (1200 tokens) -> oldest 2 fit.
    expect(out.filter((r) => r.context_only).map((r) => r.id)).toEqual(["id13", "id14"]);
    expect(out.filter((r) => !r.context_only).map((r) => r.id)).toEqual(["id1", "id2"]);
  });

  it("keeps context_only rows even when the budget is exhausted", () => {
    const h = [big(1, "old", 700), big(9, "c9"), big(10, "c10")];
    const out = select_caretaker_history(h, { target: "AI", current_round: 10, history_budget_tokens: 50 });
    // cutoff 7: rounds 9,10 context; round 1 (~209 tokens) exceeds 50 but is
    // the first eligible row, so it is kept anyway — otherwise one oversize
    // row would be dropped by every pass forever and never consolidate.
    expect(out.map((r) => r.id).sort()).toEqual(["c10", "c9", "old"]);
  });

  it("still omits rows already stamped by the target", () => {
    const h = [{ ...big(1, "a"), caretaken: ["AI"] }, big(2, "b")];
    const out = select_caretaker_history(h, { target: "AI", current_round: 5 });
    expect(out.filter((r) => !r.context_only).map((r) => r.id)).toEqual(["b"]);
  });

  it("treats non-positive budgets as uncapped", () => {
    const h = [];
    for (let r = 1; r <= 8; r++) h.push(big(r, "id" + r));
    for (const b of [0, -5, NaN]) {
      const out = select_caretaker_history(h, { target: "AI", current_round: 9, history_budget_tokens: b });
      expect(out.filter((r) => !r.context_only)).toHaveLength(6); // rounds 1..6 eligible (cutoff 6)
    }
  });

  it("enforces max_rounds oldest-first (FIFO) atomically while preserving MIN_RECENT_ROUNDS context", () => {
    const h = [];
    for (let r = 1; r <= 12; r++) {
      h.push({ id: `r${r}u`, round: r, text: `User ${r}`, caretaken: [] });
      h.push({ id: `r${r}a`, round: r, text: `AI ${r}`, caretaken: [] });
    }
    const out = select_caretaker_history(h, { target: "AI", current_round: 12, max_rounds: 3 });
    const eligible = out.filter((r) => !r.context_only);
    const context = out.filter((r) => r.context_only);
    expect(eligible.map((r) => r.id)).toEqual(["r1u", "r1a", "r2u", "r2a", "r3u", "r3a"]);
    expect(context.map((r) => r.id)).toEqual(["r10u", "r10a", "r11u", "r11a", "r12u", "r12a"]);
  });

  it("returns [] for empty input", () => {
    expect(select_caretaker_history([], { target: "AI", current_round: 5 })).toEqual([]);
  });
});

describe("normalize_history_beat", () => {
  it("uses entity_id as origin and character_name for ai turns", () => {
    const beat = normalize_history_beat({ role: "assistant", entity_id: "GLITCH", content: "Hello" });
    expect(beat?.origin).toBe("GLITCH");
    expect(beat?.character_name).toBe("GLITCH");
  });

  it("defaults origin via role_display_label when explicit origin fields are missing", () => {
    expect(normalize_history_beat({ role: "assistant", content: "Hi" })).toMatchObject({ origin: "Character", character_name: "" });
    expect(normalize_history_beat({ role: "user", content: "Hi" })).toMatchObject({ origin: "User", character_name: "You" });
    expect(normalize_history_beat({ role: "fractal", content: "Hi" })).toMatchObject({ origin: "Fractal", character_name: "" });
  });

  it("lets explicit character_name override default user label", () => {
    const beat = normalize_history_beat({ role: "user", character_name: "Orion", content: "Look out" });
    expect(beat?.origin).toBe("Orion");
    expect(beat?.character_name).toBe("Orion");
  });
});
