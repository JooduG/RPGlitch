import { CONTEXT_BUDGET } from "@config";
import { afterEach, describe, expect, it } from "vitest";
import {
  collapse_whitespace,
  compute_initials,
  count_tokens,
  format_datetime,
  format_time_label,
  get_context_window_tokens,
  normalize_comma_spacing,
  parse_bracket_display_flags,
  tokenize_inline_markdown,
  resolve_style_entry,
  to_style_dropdown_items,
  truncate_at_word,
  entity_avatar_props,
} from "./text.js";

describe("compute_initials", () => {
  it("skips title/stop prefixes", () => {
    expect(compute_initials("Lord Benedict Silvers")).toBe("BS");
    expect(compute_initials("The One Ring")).toBe("OR");
    expect(compute_initials("Sir Reginald")).toBe("R");
    expect(compute_initials("Alexander The Great")).toBe("AG");
  });

  it("honours an explicit stop-word set", () => {
    expect(compute_initials("Sir Reginald", new Set(["sir"]))).toBe("R");
    expect(compute_initials("Alexander The Great", new Set([]))).toBe("ATG");
  });

  it("keeps unicode letters and strips punctuation", () => {
    expect(compute_initials("María José")).toBe("MJ");
    expect(compute_initials("Glitch-7 (hacker)")).toBe("GH");
  });

  it("falls back to raw words when every word is a stop word", () => {
    expect(compute_initials("Dr. Professor Lord")).toBe("P");
    expect(compute_initials("Dr Lord Prof")).toBe("DLP");
  });

  it("handles empty input with a question mark", () => {
    expect(compute_initials("")).toBe("?");
    expect(compute_initials("   ")).toBe("?");
    expect(compute_initials(null)).toBe("?");
  });

  it("skips title/stop prefixes without trailing periods", () => {
    expect(compute_initials("Dr. Ada Lovelace")).toBe("AL");
    expect(compute_initials("The Lord of the Rings")).toBe("R");
  });
});

describe("format_datetime", () => {
  it("formats epoch timestamps into clean YYYY-MM-DD HH:mm", () => {
    const d = new Date(2026, 7, 29, 14, 30);
    expect(format_datetime(d.getTime())).toMatch(/^2026-08-29\s+14:30$/);
  });

  it("returns fallback dashes on null", () => {
    expect(format_datetime(null)).toBe("---");
    expect(format_datetime(undefined)).toBe("---");
  });
});

describe("format_time_label", () => {
  it("formats dates as 24-hour HH:MM clock labels", () => {
    expect(format_time_label(new Date(2026, 7, 29, 14, 30))).toMatch(/^14:30$/);
    expect(format_time_label(new Date(2026, 7, 29, 9, 5))).toMatch(/^09:05$/);
  });
});

describe("truncate_at_word", () => {
  it("truncates at word boundary within limit and appends ellipsis", () => {
    const input = "The quick brown fox jumps over the lazy dog";
    expect(truncate_at_word(input, 20)).toBe("The quick brown fox…");
    expect(truncate_at_word("Short text", 20)).toBe("Short text");
  });

  it("reserves room for the ellipsis when requested", () => {
    const out = truncate_at_word("The quick brown fox jumps over the lazy dog", 20, { reserve_ellipsis: true });
    expect(out.length).toBeLessThanOrEqual(20);
    expect(out.endsWith("…")).toBe(true);
  });

  it("honours a minimum word-boundary ratio and strips trailing punctuation", () => {
    expect(truncate_at_word("alpha beta gamma delta epsilon", 20)).toBe("alpha beta gamma…");
    expect(truncate_at_word("alpha beta gamma delta epsilon", 20, { min_bound_ratio: 0.9 })).toBe("alpha beta gamma del…");
    const out = truncate_at_word("one, two, three, four", 16, { strip_trailing_punctuation: true });
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/[,;:]…$/);
  });

  it("handles null or empty inputs", () => {
    expect(truncate_at_word(null)).toBe("");
    expect(truncate_at_word("")).toBe("");
  });

  it("never exceeds the limit for degenerate limits", () => {
    expect(truncate_at_word("hello world", 0)).toBe("");
    expect(truncate_at_word("hello wonderful world", -5)).toBe("");
    expect(truncate_at_word("hello world", 1, { reserve_ellipsis: true })).toBe("…");
  });
});

describe("collapse_whitespace & normalize_comma_spacing", () => {
  it("collapses whitespace and normalizes comma spacing", () => {
    expect(collapse_whitespace("  a \n\t b  ")).toBe("a b");
    expect(collapse_whitespace(null)).toBe("");
    expect(normalize_comma_spacing("a,b,c")).toBe("a, b, c");
    expect(normalize_comma_spacing(null)).toBe("");
  });
});

describe("count_tokens & CONTEXT_BUDGET calibration", () => {
  const original_generate_text = globalThis.window?.generate_text;

  afterEach(() => {
    if (globalThis.window) {
      if (original_generate_text === undefined) {
        delete globalThis.window.generate_text;
      } else {
        globalThis.window.generate_text = original_generate_text;
      }
    }
  });

  it("exports calibrated CONTEXT_BUDGET.CHARS_PER_TOKEN constant (3.35)", () => {
    expect(CONTEXT_BUDGET.CHARS_PER_TOKEN).toBe(3.35);
  });

  it("returns 0 for blank inputs and calibrates against CHARS_PER_TOKEN", () => {
    expect(count_tokens("")).toBe(0);
    expect(count_tokens(null)).toBe(0);
    expect(count_tokens(undefined)).toBe(0);
    expect(count_tokens("a".repeat(335))).toBe(100);
    expect(count_tokens("1234567890")).toBe(3);
    expect(count_tokens("x")).toBe(1);
  });

  it("get_context_window_tokens reads Perchance idealMaxContextTokens and falls back to FALLBACK_MAX", () => {
    expect(get_context_window_tokens()).toBe(CONTEXT_BUDGET.FALLBACK_MAX);

    globalThis.window.generate_text = () => ({ idealMaxContextTokens: 16384 });
    expect(get_context_window_tokens()).toBe(16384);

    globalThis.window.generate_text = () => ({ idealMaxContextTokens: -1 });
    expect(get_context_window_tokens()).toBe(CONTEXT_BUDGET.FALLBACK_MAX);
  });
});

describe("parse_bracket_display_flags", () => {
  it("extracts hide flag and cleans raw value", () => {
    expect(parse_bracket_display_flags("secret plan | hide")).toEqual({ value: "secret plan", is_hidden: true, weight: null });
    expect(parse_bracket_display_flags("public knowledge | show")).toEqual({ value: "public knowledge", is_hidden: false, weight: null });
    expect(parse_bracket_display_flags("public knowledge")).toEqual({ value: "public knowledge", is_hidden: false, weight: null });
    expect(parse_bracket_display_flags(null)).toEqual({ value: "", is_hidden: false, weight: null });
  });
});

describe("entity_avatar_props", () => {
  it("formats entity for Avatar atom", () => {
    const entity = {
      id: "usr_alice",
      name: "Alice Liddell",
      profile_picture: "https://example.com/alice.png",
      signature_color: "#ff0077",
      modifiers: { flipped: true },
    };
    expect(entity_avatar_props(entity)).toEqual({
      src: "https://example.com/alice.png",
      alt: "Alice Liddell",
      initials: "AL",
      signature_color: "#ff0077",
      flipped: true,
    });
  });

  it("handles null entity gracefully", () => {
    expect(entity_avatar_props(null)).toEqual({ src: "", alt: "", initials: "?", signature_color: "var(--color-gunmetal)", flipped: false });
  });
});

describe("resolve_style_entry", () => {
  it("returns the matching entry or falls back to default", () => {
    const default_entry = { id: "default", name: "Default" };
    const noir_entry = { id: "noir", name: "Noir" };
    const registry = { default: default_entry, noir: noir_entry };
    expect(resolve_style_entry("noir", registry)).toBe(noir_entry);
    expect(resolve_style_entry("missing", registry)).toBe(default_entry);
    expect(resolve_style_entry(null, registry)).toBe(default_entry);
  });
});

describe("to_style_dropdown_items", () => {
  it("transforms registry map to dropdown options", () => {
    const map = {
      default: { id: "default", name: "Default Prose" },
      noir: { id: "noir", name: "Noir Detective", prompt: "Gritty streets", portrait: "noir.png" },
      film: { id: "film", name: "Film Grain", prompt: "[STOCK: 35mm]", portrait: "film.png" },
    };
    const items = to_style_dropdown_items(map, "default");
    expect(items).toEqual([
      { value: "default", label: "Default Prose", portrait: "", tag: "DEFAULT", tooltip: "Default Prose" },
      { value: "noir", label: "Noir Detective", portrait: "noir.png", tag: "", tooltip: "Gritty streets" },
      { value: "film", label: "Film Grain", portrait: "film.png", tag: "", tooltip: "[STOCK: 35mm]" },
    ]);
  });
});

describe("tokenize_inline_markdown", () => {
  it("returns an empty array for empty, null, undefined, or whitespace-only inputs", () => {
    expect(tokenize_inline_markdown("")).toEqual([]);
    expect(tokenize_inline_markdown(null)).toEqual([]);
    expect(tokenize_inline_markdown(undefined)).toEqual([]);
    expect(tokenize_inline_markdown("   \n\n   ")).toEqual([]);
  });

  it("parses plain text without inline markdown markers", () => {
    const result = tokenize_inline_markdown("Hello world");
    expect(result).toEqual([[{ type: "text", content: "Hello world" }]]);
  });

  it("splits multiple paragraphs separated by double newlines", () => {
    const text = "First paragraph line 1.\nFirst paragraph line 2.\n\nSecond paragraph.";
    const result = tokenize_inline_markdown(text);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual([{ type: "text", content: "First paragraph line 1. First paragraph line 2." }]);
    expect(result[1]).toEqual([{ type: "text", content: "Second paragraph." }]);
  });

  it("parses bold (**strong**) tokens", () => {
    const result = tokenize_inline_markdown("This is **important** info.");
    expect(result).toEqual([
      [
        { type: "text", content: "This is " },
        { type: "strong", content: "important" },
        { type: "text", content: " info." },
      ],
    ]);
  });

  it("parses italic (*em*) tokens", () => {
    const result = tokenize_inline_markdown("A *whisper* in the dark.");
    expect(result).toEqual([
      [
        { type: "text", content: "A " },
        { type: "em", content: "whisper" },
        { type: "text", content: " in the dark." },
      ],
    ]);
  });

  it("parses bold-italic (***strong-em***) tokens", () => {
    const result = tokenize_inline_markdown("A ***critical alert*** sounded.");
    expect(result).toEqual([
      [
        { type: "text", content: "A " },
        { type: "strong-em", content: "critical alert" },
        { type: "text", content: " sounded." },
      ],
    ]);
  });

  it('parses dialogue quote ("speech") tokens', () => {
    const result = tokenize_inline_markdown('She whispered, "Stay alert."');
    expect(result).toEqual([
      [
        { type: "text", content: "She whispered, " },
        { type: "quote", content: "Stay alert." },
      ],
    ]);
  });

  it("parses complex mixed tokens within a single paragraph", () => {
    const text = 'She said, "Look at ***this***!" while **running** into the *woods*.';
    const result = tokenize_inline_markdown(text);
    expect(result).toEqual([
      [
        { type: "text", content: "She said, " },
        { type: "quote", content: "Look at ***this***!" },
        { type: "text", content: " while " },
        { type: "strong", content: "running" },
        { type: "text", content: " into the " },
        { type: "em", content: "woods" },
        { type: "text", content: "." },
      ],
    ]);
  });

  it("converts non-string inputs to string before parsing", () => {
    const result = tokenize_inline_markdown(/** @type {string} */ (/** @type {unknown} */ (12345)));
    expect(result).toEqual([[{ type: "text", content: "12345" }]]);
  });
});

describe("format_iso_date", () => {
  it("formats timestamps as canonical YYYY-MM-DD and handles invalid/empty inputs", async () => {
    const { format_iso_date } = await import("./text.js");
    expect(format_iso_date(new Date(2026, 11, 31, 14, 30))).toBe("2026-12-31");
    expect(format_iso_date(null)).toBe("---");
    expect(format_iso_date("not-a-date")).toBe("---");
    expect(format_iso_date(0)).toBe("1970-01-01");
  });
});

describe("resolve_alternation_variants", () => {
  it("resolves deeply nested alternations without leaving braces behind", async () => {
    const { resolve_alternation_variants } = await import("./text.js");
    let nested = "X";
    for (let depth = 0; depth < 40; depth++) nested = `{a|${nested}}`;
    expect(resolve_alternation_variants(nested, () => 0.99)).toBe("X");
    expect(resolve_alternation_variants("{red|blue} {x}", () => 0)).toBe("red {x}");
  });
});
