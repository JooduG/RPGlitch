/**
 * @file src/utils/text.js
 * Pure string processing, word-boundary truncation, token estimation,
 * XML escaping, and style-key resolution.
 */

import { CONTEXT_BUDGET } from "@config";
import { resolve_perchance_plugin } from "./dom.js";
import { get_signature_color } from "./palette.js";

/**
 * Common title prefixes and stop words for entity naming and initials calculation.
 * @type {ReadonlySet<string>}
 */
const NAME_PREFIX_STEMS = Object.freeze(
  new Set(["mr", "mrs", "ms", "dr", "prof", "sir", "lady", "lord", "the", "a", "an", "of", "in", "and", "or", "for", "to", "at", "by", "with"]),
);

/**
 * Returns the value itself when it is a string, otherwise "".
 * @param {unknown} value
 * @returns {string}
 */
export function as_string(value) {
  return typeof value === "string" ? value : "";
}

/**
 * Collapses every run of whitespace to a single space and trims the result.
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function collapse_whitespace(text) {
  return as_string(text).replace(/\s+/g, " ").trim();
}

/**
 * Truncates text at a word boundary within `limit`.
 * @param {string | null | undefined} text
 * @param {number} [limit=200]
 * @param {Object} [options={}]
 * @param {string} [options.ellipsis="…"]
 * @param {boolean} [options.reserve_ellipsis=false]
 * @param {number} [options.min_bound_ratio=0]
 * @param {number} [options.min_bound_chars=0]
 * @param {boolean} [options.strip_trailing_punctuation=false]
 * @returns {string}
 */
export function truncate_at_word(text, limit = 200, options = {}) {
  text = as_string(text);
  const { ellipsis = "…", reserve_ellipsis = false, min_bound_ratio = 0, min_bound_chars = 0, strip_trailing_punctuation = false } = options;

  const safe_limit = Math.max(0, Math.floor(Number(limit) || 0));
  const trimmed = text.trim();
  if (trimmed.length <= safe_limit) {
    return strip_trailing_punctuation ? trimmed.replace(/[.,;:]+$/, "") : trimmed;
  }

  const budget = reserve_ellipsis ? Math.max(0, safe_limit - ellipsis.length) : safe_limit;
  if (budget <= 0) return ellipsis.slice(0, safe_limit);
  const sub = trimmed.slice(0, budget);
  const last_space = sub.lastIndexOf(" ");
  const threshold = Math.max(min_bound_chars, Math.floor(budget * min_bound_ratio));
  const cut = (last_space > threshold ? sub.slice(0, last_space) : sub).trimEnd();
  const final = strip_trailing_punctuation ? cut.replace(/[.,;:]+$/, "") : cut;
  return `${final}${ellipsis}`;
}

/**
 * Reads Perchance's `generateText({ getMetaObject: true })` metadata safely.
 * @returns {Record<string, any> | null}
 */
function get_perchance_meta() {
  const generate_text = resolve_perchance_plugin("generate_text");
  if (typeof generate_text !== "function") return null;
  try {
    return generate_text({ getMetaObject: true }) || null;
  } catch {
    return null;
  }
}

/**
 * Returns the active context window size in tokens from Perchance metadata,
 * falling back to `CONTEXT_BUDGET.FALLBACK_MAX` when unavailable.
 * @returns {number}
 */
export function get_context_window_tokens() {
  const ideal = get_perchance_meta()?.idealMaxContextTokens;
  return Number.isFinite(ideal) && ideal > 0 ? ideal : CONTEXT_BUDGET.FALLBACK_MAX;
}

/**
 * Estimates prompt token count using the native Perchance tokenizer when present,
 * falling back to `CONTEXT_BUDGET.CHARS_PER_TOKEN` (~3.35 chars/token).
 * @param {string} text
 * @returns {number}
 */
export function count_tokens(text) {
  if (!text || typeof text !== "string" || text.length === 0) return 0;
  const meta = get_perchance_meta();
  if (meta && typeof meta.countTokens === "function") {
    try {
      return meta.countTokens(text);
    } catch {
      // Fall through to character-ratio estimate.
    }
  }
  return Math.max(1, Math.ceil(text.length / CONTEXT_BUDGET.CHARS_PER_TOKEN));
}

/**
 * Derives up to 3 uppercase initials from an entity name, skipping `stop_words`
 * when non-stop words remain.
 * @param {string | null | undefined} text
 * @param {Set<string>} [stop_words=NAME_PREFIX_STEMS]
 * @returns {string}
 */
export function compute_initials(text, stop_words = NAME_PREFIX_STEMS) {
  const words = String(text || "")
    .replace(/[‘’']/g, "")
    .replace(/[^\p{L}\s]/gu, " ")
    .trim()
    .split(/\s+/);
  const filtered = words.filter((word) => !stop_words.has(word.toLowerCase()));
  return (
    (filtered.length ? filtered : words)
      .slice(0, 3)
      .map((word) => word.charAt(0))
      .join("")
      .toUpperCase() || "?"
  );
}

/**
 * Formats a timestamp as Swedish Date Standard (`YYYY-MM-DD HH:MM`).
 * @param {number | string | Date | null | undefined} ts
 * @returns {string}
 */
export function format_datetime(ts) {
  if (ts == null || ts === "") return "---";
  const parsed = new Date(ts);
  if (Number.isNaN(parsed.getTime())) return "---";
  return parsed.toLocaleString("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");
}

/**
 * Formats a timestamp as canonical ISO `YYYY-MM-DD` (locale-independent).
 * @param {number | string | Date | null | undefined} ts
 * @returns {string}
 */
export function format_iso_date(ts) {
  if (ts == null || ts === "") return "---";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "---";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Formats a timestamp as a short clock label (`HH:MM`, 24-hour).
 * @param {Date} timestamp
 * @returns {string}
 */
export function format_time_label(timestamp) {
  if (timestamp == null || timestamp === "") return "--:--";
  const parsed = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return "--:--";
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

/**
 * Normalizes spacing after commas (e.g. `"a,b,c"` -> `"a, b, c"`).
 * @param {string} str
 * @returns {string}
 */
export const normalize_comma_spacing = (str) =>
  String(str ?? "").replace(/,([^\s])/g, (match, next, offset, whole) => (/\d/.test(whole[offset - 1] || "") && /\d/.test(next) ? match : `, ${next}`));

/**
 * Resolves a style key directly to its registry entry, falling back to `fallback`.
 * @param {string | null | undefined} key
 * @param {Record<string, any>} [registry={}]
 * @param {string} [fallback="default"]
 * @returns {any}
 */
export function resolve_style_entry(key, registry = {}, fallback = "default") {
  const resolved = key && key !== "default" && registry?.[key] ? key : fallback;
  return registry?.[resolved] ?? registry?.[fallback] ?? null;
}

/**
 * Shared `@mention` token matcher: `@HANDLE` (one or more of A–Z, a–z, 0–9, _ or -),
 * case-insensitive by construction (explicit A–Z + a–z ranges), with boundary
 * guards on both sides so emails and mid-word @ signs never match.
 * Single home for the six previous variants (brackets ×2, macros, retrieval ×2,
 * intake-editor strip). The regex carries the `g` flag — only use it with
 * `String.replace` or `String.matchAll` (both reset/clone), never hold
 * `exec` state across awaits.
 * @type {RegExp}
 */
export const MENTION_TOKEN_RE = /(?<!\w)@([A-Za-z0-9_-]+)(?![A-Za-z0-9_-])/g;

/**
 * Strips `@` prefixes from `@HANDLE` tokens, preserving the handle text.
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function strip_mention_handles(text) {
  return String(text ?? "").replace(MENTION_TOKEN_RE, "$1");
}

/**
 * Parses bracket display flags (e.g., `| hide`, `| show`, `| w:7`) from a raw bracket value.
 * @param {string | null | undefined} raw_val
 * @returns {{ value: string, is_hidden: boolean, weight: number | null }}
 */
export function parse_bracket_display_flags(raw_val) {
  if (typeof raw_val !== "string") {
    return { value: "", is_hidden: false, weight: null };
  }
  const is_hidden = /(?:^|\s)\|(?:\s*)(?:hide|private)(?:\b|$)/i.test(raw_val);
  const weight_match = /(?:^|\s)\|(?:\s*)w\s*:\s*(\d+)(?:\b|$)/i.exec(raw_val);
  const weight_num = weight_match ? Number(weight_match[1]) : NaN;
  const weight = Number.isInteger(weight_num) && weight_num >= 1 && weight_num <= 10 ? weight_num : null;
  const value = raw_val
    .replace(/(?:^|\s)\|(?:\s*)(?:hide|private)(?:\b|$)/gi, "")
    .replace(/(?:^|\s)\|(?:\s*)show(?:\b|$)/gi, "")
    .replace(/(?:^|\s)\|(?:\s*)w\s*:\s*\d+(?:\b|$)/gi, "")
    .trim();
  return { value, is_hidden, weight };
}

/**
 * Collapses an error to its first line, bounded to `max` chars.
 * @param {any} error
 * @param {string} [fallback="Image generation failed. Please try again."]
 * @param {number} [max=120]
 * @returns {string}
 */
export function first_line_error(error, fallback = "Image generation failed. Please try again.", max = 120) {
  const raw = typeof error === "string" ? error : error?.message || String(error || "");
  const first_line = raw.split(/\r?\n/)[0].replace(/\s+/g, " ").trim();
  if (!first_line) return fallback;
  return first_line.length > max ? `${first_line.slice(0, max - 3)}...` : first_line;
}

/**
 * Transforms an entity record into standard Avatar atom props.
 * @param {Record<string, any> | null | undefined} entity
 * @returns {{ src: string, alt: string, initials: string, signature_color: string, flipped: boolean }}
 */
export function entity_avatar_props(entity) {
  if (!entity || typeof entity !== "object") {
    return { src: "", alt: "", initials: "?", signature_color: "var(--color-gunmetal)", flipped: false };
  }

  const name = entity.name || entity.id || "Entity";
  const src = entity.profile_picture || entity.portrait || entity.avatar_url || "";
  const initials = compute_initials(name);
  const signature_color = get_signature_color(entity);
  const flipped = Boolean(entity.modifiers?.flipped);

  return { src, alt: name, initials, signature_color, flipped };
}

/**
 * Converts a style registry map into standard Dropdown item options.
 * @param {Record<string, any> | null | undefined} styles_map
 * @param {string} [default_key="default"]
 * @returns {Array<{ value: string, label: string, portrait: string, tag: string, tooltip: string }>}
 */
export function to_style_dropdown_items(styles_map, default_key = "default") {
  if (!styles_map || typeof styles_map !== "object") {
    return [];
  }

  return Object.values(styles_map).map((style) => ({
    value: style.id || "",
    label: style.name || style.id || "",
    portrait: style.portrait || "",
    tag: style.id === default_key ? "DEFAULT" : "",
    tooltip: style.prompt || style.name || "",
  }));
}

const INLINE_TOKEN_REGEX = /\*\*\*([\s\S]+?)\*\*\*|\*\*([\s\S]+?)\*\*|\*([\s\S]+?)\*|"([^"]+)"/g;

/**
 * @typedef {"text" | "strong" | "em" | "strong-em" | "quote"} MarkdownTokenType
 */

/**
 * @typedef {Object} MarkdownToken
 * @property {MarkdownTokenType} type
 * @property {string} content
 */

/**
 * @typedef {MarkdownToken[]} MarkdownParagraph
 */

/**
 * Parses lightweight inline markdown prose into structured paragraph token arrays.
 * @param {string | unknown} text
 * @returns {MarkdownParagraph[]}
 */
export function tokenize_inline_markdown(text) {
  if (text === null || text === undefined || text === "") return [];

  const raw_str = typeof text !== "string" ? String(text) : text;
  if (!raw_str.trim()) return [];

  return raw_str.split(/\n\s*\n/).map((paragraph) => {
    const normalized = paragraph.replace(/\n/g, " ");
    /** @type {MarkdownToken[]} */
    const tokens = [];
    let last_index = 0;
    let match;

    INLINE_TOKEN_REGEX.lastIndex = 0;

    while ((match = INLINE_TOKEN_REGEX.exec(normalized)) !== null) {
      if (match.index > last_index) {
        tokens.push({ type: "text", content: normalized.substring(last_index, match.index) });
      }

      if (match[1] !== undefined) {
        tokens.push({ type: "strong-em", content: match[1] });
      } else if (match[2] !== undefined) {
        tokens.push({ type: "strong", content: match[2] });
      } else if (match[3] !== undefined) {
        tokens.push({ type: "em", content: match[3] });
      } else if (match[4] !== undefined) {
        tokens.push({ type: "quote", content: match[4] });
      }

      last_index = match.index + match[0].length;
    }

    if (last_index < normalized.length) {
      tokens.push({ type: "text", content: normalized.substring(last_index) });
    }

    return tokens;
  });
}

/**
 * Resolves Perchance-style `{Option A | Option B}` alternation blocks once
 * into a single chosen option. Supports nested braces; leaves braces without
 * `|` untouched.
 *
 * @param {string | null | undefined} text
 * @param {() => number} [rng=Math.random]
 * @returns {string}
 */
export function resolve_alternation_variants(text, rng = Math.random) {
  if (typeof text !== "string" || !text.includes("{") || !text.includes("|")) return text ?? "";
  let current = text;
  const innermost_re = /\{([^{}]*\|[^{}]*)\}/g;
  // Each pass resolves one brace-nesting level; the cap must exceed any
  // realistic nesting depth or outer braces leak into the output unresolved.
  // Termination is structural (every changed pass removes a brace pair), so
  // the cap is only a safety bound, not a depth limit in practice.
  for (let pass = 0; pass < 1024; pass++) {
    let changed = false;
    const next = current.replace(innermost_re, (_, inner) => {
      changed = true;
      const options = inner.split("|").map((opt) => opt.trim());
      const index = Math.min(options.length - 1, Math.max(0, Math.floor(rng() * options.length)));
      return options[index];
    });
    current = next;
    if (!changed) break;
  }
  return current;
}
