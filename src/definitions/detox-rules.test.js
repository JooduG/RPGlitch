/**
 * ============================================================================
 * src/definitions/detox-rules.test.js
 * 🎙️ PROSE DETOX & ANTI-AI RULES TEST SUITE
 * ============================================================================
 */

import { describe, expect, it } from "vitest";
import { DETOX_RULES } from "./detox-rules.js";

const LEGACY_STYLE_KEYS = new Set(["casual", "lyrical", "primal", "clinical"]);

function is_valid_replacement(replace) {
  if (typeof replace === "function") return true;
  if (Array.isArray(replace)) {
    return replace.length > 0 && replace.every((item) => typeof item === "string");
  }
  if (!replace || typeof replace !== "object") return false;
  const entries = Object.entries(replace);
  return entries.length > 0 && entries.every(([key, pool]) => !LEGACY_STYLE_KEYS.has(key) && Array.isArray(pool) && pool.length > 0);
}

describe("detox-rules taxonomy", () => {
  it("exports comprehensive frozen DETOX_RULES", () => {
    expect(Array.isArray(DETOX_RULES)).toBe(true);
    expect(DETOX_RULES.length).toBe(123);
    expect(Object.isFrozen(DETOX_RULES)).toBe(true);
  });

  it("uses pattern-only rules with unified replacement pools or callbacks", () => {
    for (const rule of DETOX_RULES) {
      expect(rule.pattern instanceof RegExp).toBe(true);
      expect(rule.regex).toBeUndefined();
      expect(is_valid_replacement(rule.replace)).toBe(true);
    }
  });

  it("places specific phrase rules before their generic word counterparts", () => {
    const idx = (needle) => DETOX_RULES.findIndex((rule) => rule.pattern.source.includes(needle));

    expect(idx("rough,?")).toBeGreaterThan(-1);
    expect(idx("rough,?")).toBeLessThan(idx("rasp(ed|ing|s)?"));

    expect(idx("steady|soft")).toBeGreaterThan(-1);
    expect(idx("steady|soft")).toBeLessThan(idx("hum(med|ming|s)?"));

    expect(idx("stands\\s+as\\s+a\\s+testament")).toBeGreaterThan(-1);
    expect(idx("stands\\s+as\\s+a\\s+testament")).toBeLessThan(idx("(is|was|stands?|stood)\\s+a\\s+testament"));
  });

  it("executes functional callback and anti-AI form-map rules", () => {
    const marrow_rule = DETOX_RULES.find((candidate_rule) => candidate_rule.pattern.source.includes("marrow"));
    expect(marrow_rule).toBeDefined();
    expect(typeof marrow_rule.replace).toBe("function");
    expect("marrow of his teeth".replace(marrow_rule.pattern, marrow_rule.replace)).toMatch(/teeth|jaw|bones/);

    const ear_rule = DETOX_RULES.find((candidate_rule) => candidate_rule.pattern.source.includes("shell of"));
    expect(ear_rule).toBeDefined();
    expect("shell of his ear".replace(ear_rule.pattern, ear_rule.replace)).toBe("his ear");

    const apply_callbacks = (text) =>
      DETOX_RULES.reduce((acc, rule) => (typeof rule.replace === "function" ? acc.replace(rule.pattern, rule.replace) : acc), text);

    expect(apply_callbacks("Utilizing tapestries, we delved into it.")).toBe("Using weaves, we dug into it.");
    expect(apply_callbacks("A pang of guilt hit her.")).toMatch(/^A (knot|wave|stab|twinge) of guilt hit her\.$/);
    expect(apply_callbacks("A pang of guilt hit her.")).not.toContain("$1");
  });

  it("never embeds hardcoded gendered pronouns or literal $N tokens in pool strings", () => {
    const forbidden_pronoun_re = /\b(his|her|him|himself|herself)\b/i;
    const dollar_token_re = /\$\d/;
    const pool_strings = DETOX_RULES.flatMap((rule) => {
      if (typeof rule.replace === "function") return [];
      return Array.isArray(rule.replace) ? rule.replace : Object.values(rule.replace).flat();
    });
    expect(pool_strings.length).toBeGreaterThan(0);
    for (const item of pool_strings) {
      expect(forbidden_pronoun_re.test(item)).toBe(false);
      expect(dollar_token_re.test(item)).toBe(false);
    }
  });
});
