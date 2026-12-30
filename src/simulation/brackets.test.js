import { describe, expect, it } from "vitest";
import { BRACKET_KEYS, apply_tagged_field_deltas, extract_entity_relationships, format_tagged_fields, parse_tagged_fields } from "./brackets.js";

describe("parse_tagged_fields", () => {
  it("parses positions for in-place surgery", () => {
    const entries = parse_tagged_fields("ab [K: v] cd");
    expect(entries).toHaveLength(1);
    expect(entries[0].start).toBe(3);
    expect(entries[0].end).toBe(9);
    expect(entries[0].key).toBe("K");
  });
  it("reads weight and visibility (F21: is_origin flag retired)", () => {
    const [entry] = parse_tagged_fields("[SECRET: ambush | hide | w: 8]");
    expect(entry.hidden).toBe(true);
    expect(entry.weight).toBe(8);
  });
  it("ignores the retired is_origin flag instead of swallowing the value", () => {
    const [entry] = parse_tagged_fields("[SECRET: ambush | is_origin]");
    expect(entry.value).toBe("ambush");
  });
});

describe("format_tagged_fields (in-place, prose-safe)", () => {
  it("returns prose without entries unchanged", () => {
    expect(format_tagged_fields("Just a story.", { see_hidden: "none" })).toBe("Just a story.");
  });
  it("keeps surrounding prose (not a rebuild)", () => {
    expect(format_tagged_fields("He said hello [MOOD: cheerful] and left.", { see_hidden: "none" })).toBe("He said hello [MOOD: cheerful] and left.");
  });
  it("drops hidden entries with prose intact", () => {
    expect(format_tagged_fields("Scout report [SECRET: ambush | hide] done.", { see_hidden: "none" })).toBe("Scout report done.");
  });
  it("keeps | hide signal for owner/all", () => {
    expect(format_tagged_fields("[SECRET: ambush | hide]", { see_hidden: "all" })).toBe("[SECRET: ambush | hide]");
    expect(format_tagged_fields("[SECRET: ambush | hide]", { see_hidden: "own", is_counterpart: false })).toBe("[SECRET: ambush | hide]");
  });
  it("drops hidden entries for counterpart", () => {
    expect(format_tagged_fields("A [SECRET: ambush | hide] B", { see_hidden: "own", is_counterpart: true })).toBe("A B");
  });
  it("strips engine flags on shown entries", () => {
    expect(format_tagged_fields("[MOOD: cheerful | w: 8]", { see_hidden: "all" })).toBe("[MOOD: cheerful]");
  });
  it("rejoins comma lists without orphan separators", () => {
    expect(format_tagged_fields("[A: 1], [SECRET: x | hide], [B: 2]", { see_hidden: "none" })).toBe("[A: 1], [B: 2]");
  });
  it("drops visual-excluded keys in visual mode", () => {
    expect(format_tagged_fields("[SECRET: x] [MOOD: ok]", { visual_only: true })).toBe("[MOOD: ok]");
  });
  it("reveal_hidden strips the flag but keeps the entry", () => {
    expect(format_tagged_fields("[SECRET: ambush | hide]", { reveal_hidden: true })).toBe("[SECRET: ambush]");
  });
});

describe("apply_tagged_field_deltas", () => {
  it("overwrites single-value keys", () => {
    expect(apply_tagged_field_deltas("[MOOD: sad]", "[MOOD: happy]")).toContain("[MOOD: happy");
  });
  it("clears keys on none/cleared", () => {
    expect(apply_tagged_field_deltas("[MOOD: sad] [A: 1]", "[MOOD: none]")).not.toContain("MOOD");
  });
});

describe("BRACKET_KEYS.clothing", () => {
  it("contains canonical clothing keys and excludes weapon/gear keys", () => {
    expect(BRACKET_KEYS.clothing.has("SHIRT")).toBe(true);
    expect(BRACKET_KEYS.clothing.has("PANTS")).toBe(true);
    expect(BRACKET_KEYS.clothing.has("ARMOR")).toBe(true);
    expect(BRACKET_KEYS.clothing.has("CLOTHING")).toBe(true);
    expect(BRACKET_KEYS.clothing.has("HARDWARE")).toBe(false);
    expect(BRACKET_KEYS.clothing.has("EQUIPMENT")).toBe(false);
    expect(BRACKET_KEYS.clothing.has("GEAR")).toBe(false);
  });

  it("[CLOTHING: naked] clears clothing without disarming HARDWARE/EQUIPMENT/GEAR", () => {
    const result = apply_tagged_field_deltas("[SHIRT: linen], [GEAR: rifle], [EQUIPMENT: pack], [HARDWARE: deck]", "[CLOTHING: naked]");
    expect(result).not.toContain("SHIRT");
    expect(result).toContain("GEAR: rifle");
    expect(result).toContain("EQUIPMENT: pack");
    expect(result).toContain("HARDWARE: deck");
  });
});

describe("BRACKET_KEYS.clear & aggregate behavior", () => {
  it("exposes canonical clearing tokens in a Set and aggregates INVENTORY/STASH", () => {
    expect(BRACKET_KEYS.clear.has("none")).toBe(true);
    expect(BRACKET_KEYS.clear.has("healed")).toBe(true);
    expect(apply_tagged_field_deltas("[INVENTORY: sword]", "[INVENTORY: shield]")).toContain("sword, shield");
    expect(apply_tagged_field_deltas("[STASH: coin]", "[STASH: gem]")).toContain("coin, gem");
  });
});

describe("visual exclusion via format_tagged_fields & BRACKET_KEYS.excluded", () => {
  it("exports BRACKET_KEYS.excluded set derived from aggregate + SECRET/PLAN/STATUS", () => {
    expect(BRACKET_KEYS.excluded).toBeInstanceOf(Set);
    expect(BRACKET_KEYS.excluded.has("INVENTORY")).toBe(true);
    expect(BRACKET_KEYS.excluded.has("STASH")).toBe(true);
    expect(BRACKET_KEYS.excluded.has("SECRET")).toBe(true);
    expect(BRACKET_KEYS.excluded.has("PLAN")).toBe(true);
    expect(BRACKET_KEYS.excluded.has("STATUS")).toBe(true);
  });

  it("returns empty string for falsey inputs", () => {
    expect(format_tagged_fields("", { visual_only: true })).toBe("");
    expect(format_tagged_fields(null, { visual_only: true })).toBe("");
    expect(format_tagged_fields(undefined, { visual_only: true })).toBe("");
  });

  it("preserves raw prose if no pseudo-JSON brackets are parsed", () => {
    const raw = "A lone figure stands in the rain";
    expect(format_tagged_fields(raw, { visual_only: true })).toBe(raw);
  });

  it("strips visual excluded keys and retains visual keys", () => {
    const input = "[SHIRT: red tunic] [INVENTORY: dagger, potion] [HAIR: raven] [SECRET: knows the truth] [STATUS: bleeding]";
    const result = format_tagged_fields(input, { visual_only: true });
    expect(result).toContain("[SHIRT: red tunic]");
    expect(result).toContain("[HAIR: raven]");
    expect(result).not.toContain("INVENTORY");
    expect(result).not.toContain("SECRET");
    expect(result).not.toContain("STATUS");
  });
});

describe("extract_entity_relationships", () => {
  const known = {
    ALL: [
      { id: "silvers", name: "Lord Benedict Silvers" },
      { id: "glitch", name: "Glitch" },
      { id: "nova", name: "Nova City" },
    ],
  };

  it("harvests value-referenced @HANDLEs across all 6 quadrant fields as arrays without overwriting", () => {
    const orion = {
      id: "orion",
      name: "Orion",
      eternal_physical: "[TATTOO: glowing mark from @NOVA]",
      eternal_non_physical: "[RIVALRY: @GLITCH hacker rivalry], [SPONSORSHIP: @SILVERS protein deal]",
      present_physical: "[DANCING_MAN: @GLITCH watching from the rooftop]",
      present_non_physical: "[FOCUS: @SILVERS' posture], [SUSPICION: @SILVERS' motives | hide]",
      future: "[GOAL: dismantle @SILVERS' composure]",
      past: "[BREACH: @GLITCH and @SILVERS clashed at @NOVA]",
    };

    const rels = extract_entity_relationships(orion, known, "owner");
    expect(rels.get("SILVERS").present).toEqual([
      { key: "FOCUS", value: "@SILVERS' posture", hidden: false },
      { key: "SUSPICION", value: "@SILVERS' motives", hidden: true },
    ]);
    expect(rels.get("SILVERS").future).toEqual([{ key: "GOAL", value: "dismantle @SILVERS' composure", hidden: false }]);
    expect(rels.get("GLITCH").present).toEqual([{ key: "DANCING_MAN", value: "@GLITCH watching from the rooftop", hidden: false }]);
    expect(rels.get("NOVA").eternal).toEqual([{ key: "TATTOO", value: "glowing mark from @NOVA", hidden: false }]);
    // Multi-target past bracket emits an edge to each referenced target
    expect(rels.get("GLITCH").past).toEqual([{ key: "BREACH", value: "@GLITCH and @SILVERS clashed at @NOVA", hidden: false }]);
    expect(rels.get("SILVERS").past).toEqual([{ key: "BREACH", value: "@GLITCH and @SILVERS clashed at @NOVA", hidden: false }]);
    expect(rels.get("NOVA").past).toEqual([{ key: "BREACH", value: "@GLITCH and @SILVERS clashed at @NOVA", hidden: false }]);
  });

  it("filters | hide entries for 'other' perspective and ignores unknown @words", () => {
    const entity = {
      id: "orion",
      name: "Orion",
      present_non_physical: "[PUBLIC: trusts @SILVERS | show], [SECRET: plotting against @SILVERS | hide], [NOTE: @UNKNOWN_HANDLE]",
    };
    const other_rels = extract_entity_relationships(entity, known, "other");
    expect(other_rels.get("SILVERS").present).toEqual([{ key: "PUBLIC", value: "trusts @SILVERS", hidden: false }]);
    expect(other_rels.has("UNKNOWN_HANDLE")).toBe(false);
  });

  it("skips RESERVED_MACROS (@ME, @YOU, @USER, @CHAR, @FRACTAL) during relationship extraction", () => {
    const entity = { id: "orion", name: "Orion", present_non_physical: "[BOND: @ME watches @YOU and @USER]" };
    const rels = extract_entity_relationships(entity, { ...known, USER: { id: "u1", name: "Alex" } }, "owner");
    expect(rels.size).toBe(0);
  });
});

describe("apply_tagged_field_deltas (exact-duplicate suppression)", () => {
  it("skips a new key whose value is already recorded verbatim", () => {
    expect(apply_tagged_field_deltas("[LOSS_OF_TOOL: dropped wrench down a storm drain]", "[SCAVENGING_LOSS: dropped wrench down a storm drain]")).toBe(
      "[LOSS_OF_TOOL: dropped wrench down a storm drain]",
    );
  });

  it("keeps paraphrased restatements for the prompt layer to judge", () => {
    const out = apply_tagged_field_deltas("[LOSS_OF_TOOL: dropped favorite wrench]", "[SCAVENGING_LOSS: lost favorite wrench in storm drain]");
    expect(out).toContain("LOSS_OF_TOOL");
    expect(out).toContain("SCAVENGING_LOSS");
  });

  it("still overwrites the same key with new content", () => {
    expect(apply_tagged_field_deltas("[MOOD: sad]", "[MOOD: happy]")).toContain("[MOOD: happy");
  });

  it("still honors [KEY: none] deletions", () => {
    expect(apply_tagged_field_deltas("[WRENCH: steel]", "[WRENCH: none]")).not.toContain("WRENCH");
  });

  it("honors a weight raise on identical text", () => {
    expect(apply_tagged_field_deltas("[SECRET: ambush | w: 5]", "[RUSE: ambush | w: 9]")).toContain("RUSE");
  });

  it("skips an identical nested INVENTORY restatement", () => {
    expect(apply_tagged_field_deltas("[INVENTORY: [BRASS_KEY: tucked]]", "[STASH: [BRASS_KEY: tucked]]")).not.toContain("STASH");
  });

  it("still applies a hide-flag update on identical text", () => {
    expect(apply_tagged_field_deltas("[SECRET: ambush]", "[RUSE: ambush | hide]")).toContain("RUSE");
  });

  it("preserves a single | hide without doubling and unhides on | show", () => {
    const preserved = apply_tagged_field_deltas("[SECRET: old | hide]", "[SECRET: updated]");
    expect(preserved).toBe("[SECRET: updated | hide]");

    const shown = apply_tagged_field_deltas("[SECRET: old | hide]", "[SECRET: revealed | show]");
    expect(shown).toBe("[SECRET: revealed]");
  });

  it("preserves | show | w:N flag formatting without degrading to | w: N", () => {
    const out = apply_tagged_field_deltas("[FIXATION: seeking @GLITCH | show | w:7]", "[MOOD: calm]");
    expect(out).toContain("[FIXATION: seeking @GLITCH | show | w:7]");
  });
});

describe("parse_tagged_fields brace-safe flag splitting & resolve_alternation_variants", () => {
  it("preserves {Option A | Option B} pipes inside bracket values while still parsing trailing flags", () => {
    const [entry] = parse_tagged_fields("[HAIR: {red | blonde} | hide | w:7]");
    expect(entry.key).toBe("HAIR");
    expect(entry.value).toBe("{red | blonde}");
    expect(entry.hidden).toBe(true);
    expect(entry.weight).toBe(7);
  });

  it("resolve_alternation_variants resolves flat and nested alternations deterministically", async () => {
    const { resolve_alternation_variants } = await import("@utils");
    expect(resolve_alternation_variants("[HAIR: {red | blonde}]", () => 0)).toBe("[HAIR: red]");
    expect(resolve_alternation_variants("[HAIR: {red | blonde}]", () => 0.99)).toBe("[HAIR: blonde]");
    expect(resolve_alternation_variants("{a {b | c} | d}", () => 0)).toBe("a b");
    expect(resolve_alternation_variants("plain {not_alternation} text", () => 0)).toBe("plain {not_alternation} text");
  });
});
