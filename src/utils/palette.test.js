/**
 * @file src/utils/palette.test.js
 * Unit tests for the 15-color signature palette, pigment labels, CSS resolution,
 * hash fallback pool, and strict lowercase token matching.
 */

import { PREMADES } from "@definitions";
import { describe, expect, it } from "vitest";
import { get_signature_color, get_signature_label } from "./palette.js";
import { PALETTE, SIGNATURE_COLORS } from "./tokens.js";

const EXPECTED_SIGNATURES = {
  amber: "Pumpkin Amber",
  blue: "Space Blue",
  cyan: "Electric Cyan",
  emerald: "Emerald Green",
  green: "Forest Green",
  indigo: "Deep Indigo",
  lime: "Toxic Green",
  orange: "Rusty Orange",
  pink: "Adrenaline Pink",
  purple: "Proud Purple",
  red: "Crimson Red",
  rose: "Soft Rose",
  teal: "Scientific Teal",
  violet: "Twilight Violet",
  yellow: "Lemon Yellow",
};

describe("signature palette (15 colors)", () => {
  it("exports all 15 sorted lowercase tokens with pigment labels and CSS vars", () => {
    expect(SIGNATURE_COLORS).toHaveLength(15);
    expect([...SIGNATURE_COLORS]).toEqual(Object.keys(EXPECTED_SIGNATURES).sort());

    for (const [token, label] of Object.entries(EXPECTED_SIGNATURES)) {
      expect(PALETTE[token]).toMatchObject({ label, css: `var(--color-${token})` });
      expect(get_signature_label(token)).toBe(label);
      expect(get_signature_color(token)).toBe(`var(--color-${token})`);
    }
  });

  it("assigns the expected lowercase tokens to every premade", () => {
    const by_handle = Object.fromEntries(PREMADES.map((entity) => [entity.handle, entity.signature_color]));
    expect(by_handle).toEqual({
      ORION: "pink",
      GLITCH: "cyan",
      SILVERS: "red",
      HANK: "orange",
      ELIAS: "teal",
      JULIEN: "rose",
      BEAST: "lime",
      NOVA: "purple",
      ASHENWEALD: "green",
      TARTARUS: "blue",
    });
  });

  it("uses exact lowercase match only (Title-Case values fall back to hash)", () => {
    const raw = { id: "hash-check-1", name: "Legacy Entity", signature_color: "Yellow" };
    const hashed_label = get_signature_label({ id: "hash-check-1", name: "Legacy Entity" });
    const hashed_color = get_signature_color({ id: "hash-check-1", name: "Legacy Entity" });
    expect(get_signature_label(raw)).toBe(hashed_label);
    expect(get_signature_color(raw)).toBe(hashed_color);
  });

  it("returns Frozen for nullish entities and preserves literal CSS colors", () => {
    expect(get_signature_label(null)).toBe("Frozen");
    expect(get_signature_color(null)).toBe("var(--color-frozen)");
    expect(get_signature_color("var(--color-dev)")).toBe("var(--color-dev)");
    expect(get_signature_color("#ff0077")).toBe("#ff0077");
  });

  it("hashes across the full 15-color signature pool", () => {
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      seen.add(get_signature_label({ id: `entity-${i}`, name: `Entity ${i}` }));
    }
    expect(seen.size).toBe(15);
  });
});
