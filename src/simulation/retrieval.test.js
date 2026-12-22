import { describe, expect, it } from "vitest";
import {
  dequantize_int8,
  find_superseded_memory_keys,
  quantize_int8,
  rank_memories,
  sanitize_for_embedding,
  scope_memory_id,
  select_context_memories,
} from "./retrieval.js";

describe("sanitize_for_embedding & int8 quantization", () => {
  it("strips bracket/flag syntax and maps @ENTITY_ID handles", () => {
    const out = sanitize_for_embedding("[VAULT: @ELARA_VANCE hid @OBSIDIAN_KEY | flag:secret]", { ELARA_VANCE: "Elara" });
    expect(out).toBe("Elara hid obsidian key");
  });

  it("quantizes and dequantizes Float32 vectors with minimal error", () => {
    const src = new Float32Array([0.5, -0.25, 0.125, 0.0]);
    const { vec_i8, scale } = quantize_int8(src);
    expect(vec_i8).toBeInstanceOf(Int8Array);
    const restored = dequantize_int8(vec_i8, scale);
    for (let i = 0; i < src.length; i++) {
      expect(restored[i]).toBeCloseTo(src[i], 2);
    }
  });
});

describe("rank_memories", () => {
  it("does NOT boost origin entries when no query signals are supplied (F21: origin boost removed)", () => {
    const ranked = rank_memories(
      [
        { id: "a", text: "plain", is_origin: false, weight: 5 },
        { id: "b", text: "origin", is_origin: true, weight: 5 },
      ],
      null,
    );
    expect(ranked.map((r) => r.item.id)).toEqual(["a", "b"]);
    expect(ranked[0].score).toBe(ranked[1].score);
  });

  it("ranks BM25 + @ENTITY_ID matches above zero-match origins via Signal-Gated RRF", () => {
    const ranked = rank_memories(
      [
        { id: "irrelevant_origin", text: "Childhood bakery in spring", is_origin: true },
        { id: "relevant", text: "@ELARA hid the obsidian vault key", is_origin: false },
      ],
      { query_text: "Where is the obsidian vault key?", active_entity_ids: ["ELARA"] },
    );
    expect(ranked[0].item.id).toBe("relevant");
    expect(ranked[1].score).toBe(0);
  });
});

describe("select_context_memories", () => {
  it("selects from primary pool and respects total_budget_tokens", () => {
    const { selected, total_tokens } = select_context_memories({
      primary_memories: [{ id: "p", text: "x".repeat(30) }],
      lore_memories: [{ id: "l", text: "y".repeat(300) }],
      total_budget_tokens: 20,
    });
    expect(selected.map((s) => s.id)).toEqual(["p"]);
    expect(total_tokens).toBeLessThanOrEqual(20);
  });

  it("does not select the same candidate twice when it appears in both pools", () => {
    const shared = { id: "s", text: "x".repeat(30) };
    const { selected } = select_context_memories({ primary_memories: [shared], lore_memories: [shared], total_budget_tokens: 500 });
    expect(selected).toHaveLength(1);
    expect(selected[0].id).toBe("s");
  });
});

describe("scope_memory_id (owner-scoped vector cache)", () => {
  it("scopes cache ids per entity slot", () => {
    expect(scope_memory_id("AI", "EVENT")).toBe("AI:EVENT");
    expect(scope_memory_id("user", "EVENT")).toBe("USER:EVENT");
    expect(scope_memory_id("USER", "EVENT")).not.toBe(scope_memory_id("AI", "EVENT"));
  });

  it("resolves same-named memories from different entities without collision", () => {
    const cache = new Map([
      ["AI:EVENT", [0.1]],
      ["USER:EVENT", [0.2]],
    ]);
    const attach = (m) => cache.get(scope_memory_id(m.owner, m.key));
    expect(attach({ owner: "AI", key: "EVENT" })).toEqual([0.1]);
    expect(attach({ owner: "USER", key: "EVENT" })).toEqual([0.2]);
  });

  it("does not boost uncached memories above cached ones or pass low-cosine 2-item pools", async () => {
    const { rank_memories } = await import("./retrieval.js");
    const cached = { key: "A", text: "lantern gate", vector: [1, 0] };
    const uncached = { key: "B", text: "lantern gate" };
    const ranked = rank_memories([cached, uncached], { query_text: "lantern", query_vector: [0.1, 0.99] });
    expect(ranked[0].item.key).toBe("A");
    expect(ranked[0].score).toBeLessThan(0.02);
    expect(ranked[1].score).toBeLessThan(ranked[0].score);
  });
});

describe("MMR diversity reranking & find_superseded_memory_keys", () => {
  it("suppresses near-duplicate memories (> 0.90) and promotes diverse candidates", () => {
    const query_vec = [1, 0, 0];
    const primary_memories = [
      { id: "m1", key: "M1", text: "obsidian key in vault", vector: [1, 0, 0] },
      { id: "m2", key: "M2", text: "obsidian key in vault duplicate", vector: [0.99, 0.1, 0] },
      { id: "m3", key: "M3", text: "silver compass at dock", vector: [0.5, 0.866, 0] },
    ];

    const { selected } = select_context_memories({ primary_memories, query_vector: query_vec, query_text: "obsidian key", total_budget_tokens: 500 });

    const ids = selected.map((s) => s.id);
    expect(ids).toContain("m1");
    expect(ids).not.toContain("m2");
    expect(ids).toContain("m3");
  });

  it("finds superseded keys above threshold within owner prefix while excluding self", () => {
    const existing = new Map([
      ["AI:OLD_KEY", [0.99, 0.1, 0]],
      ["AI:OTHER_KEY", [0, 1, 0]],
      ["AI:NEW_KEY", [1, 0, 0]],
      ["USER:OLD_KEY", [1, 0, 0]],
    ]);

    const superseded = find_superseded_memory_keys([1, 0, 0], existing, "AI", 0.87, "NEW_KEY");
    expect(superseded).toEqual(["OLD_KEY"]);
  });
});
