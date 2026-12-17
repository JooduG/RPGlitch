/**
 * @file src/utils/text.js
 * Pure string processing, word-boundary truncation, token estimation,
 * XML escaping, and style-key resolution.
 */

import { CONTEXT_BUDGET } from "@config";
import { get_signature_color } from "./palette.js";

/**
 * Common title prefixes and stop words for entity naming and initials calculation.
 * @type {ReadonlyArray<string>}
 */
const NAME_PREFIXES = Object.freeze([
  "mr",
  "mrs",
  "ms",
  "dr",
  "prof",
  "sir",
  "lady",
  "lord",
  "the",
  "a",
  "an",
  "of",
  "in",
  "and",
  "or",
  "for",
  "to",
  "at",
  "by",
  "with",
]);

/**
 * Stop-word set derived from `NAME_PREFIXES` for `compute_initials`.
 * @type {ReadonlySet<string>}
 */
const NAME_PREFIX_STEMS = Object.freeze(new Set(NAME_PREFIXES));

/**
 * Collapses every run of whitespace to a single space and trims the result.
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function collapse_whitespace(text) {
  if (!text || typeof text !== "string") return "";
  return text.replace(/\s+/g, " ").trim();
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
  if (!text || typeof text !== "string") return "";
  const { ellipsis = "…", reserve_ellipsis = false, min_bound_ratio = 0, min_bound_chars = 0, strip_trailing_punctuation = false } = options;

  const trimmed = text.trim();
  if (trimmed.length <= limit) {
    return strip_trailing_punctuation ? trimmed.replace(/[.,;:]+$/, "") : trimmed;
  }

  const budget = reserve_ellipsis ? Math.max(1, limit - ellipsis.length) : limit;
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
  if (typeof window !== "undefined" && typeof window.generateText === "function") {
    try {
      return window.generateText({ getMetaObject: true }) || null;
    } catch {
      return null;
    }
  }
  return null;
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
 * Strips markdown formatting characters and collapses whitespace.
 * @param {string | null | undefined} text
 * @param {number} [limit=500]
 * @returns {string}
 */
export function clean_text(text, limit = 500) {
  if (!text || typeof text !== "string") return "";
  const clean = collapse_whitespace(text.replace(/[*_~`#[\]]/g, " "));
  if (limit && clean.length > limit) {
    return truncate_at_word(clean, limit, { ellipsis: "..." });
  }
  return clean;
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
 * Formats snake_case keys into UI labels (e.g. `"non_physical"` -> `"Non-Physical"`).
 * @param {string | null | undefined} key
 * @returns {string}
 */
export function format_key_as_label(key) {
  if (!key || typeof key !== "string") return "";
  if (key === "non_physical") return "Non-Physical";
  return key
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Formats a timestamp as Swedish Date Standard (`YYYY-MM-DD HH:MM`).
 * @param {number | string | Date | null | undefined} ts
 * @returns {string}
 */
export function format_datetime(ts) {
  if (!ts) return "---";
  return new Date(ts).toLocaleString("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");
}

/**
 * Formats a timestamp as canonical ISO `YYYY-MM-DD` (locale-independent).
 * @param {number | string | Date | null | undefined} ts
 * @returns {string}
 */
export function format_iso_date(ts) {
  if (!ts) return "---";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "---";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Normalizes spacing after commas (e.g. `"a,b,c"` -> `"a, b, c"`).
 * @param {string} str
 * @returns {string}
 */
export const normalize_comma_spacing = (str) => String(str ?? "").replace(/,([^\s])/g, ", $1");

/**
 * Escapes characters for safe use in XML attributes and strict XML nodes.
 * @param {string | null | undefined} str
 * @returns {string}
 */
export function escape_xml(str) {
  if (typeof str !== "string") return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\[/g, "&#91;")
    .replace(/\]/g, "&#93;");
}

/**
 * Escapes only `<` and `>` for LLM prompt text nodes so pseudo-JSON `[KEY: value]`
 * tags and dialogue remain verbatim while preventing tag injection.
 * @param {string | null | undefined} str
 * @returns {string}
 */
export function prompt_escape(str) {
  if (typeof str !== "string") return "";
  return str.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Resolves a style key across an explicit override, an app-level choice, and a fallback.
 * @param {string | null | undefined} explicit_style
 * @param {string | null | undefined} app_style
 * @param {Record<string, any>} [registry={}]
 * @param {string} [fallback=""]
 * @returns {string}
 */
export function resolve_style(explicit_style, app_style, registry = {}, fallback = "") {
  if (explicit_style && explicit_style !== "default" && registry?.[explicit_style]) {
    return explicit_style;
  }
  if (app_style && app_style !== "default" && registry?.[app_style]) {
    return app_style;
  }
  return fallback;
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
 * @param {any} err
 * @param {string} [fallback="Image generation failed. Please try again."]
 * @param {number} [max=120]
 * @returns {string}
 */
export function first_line_error(err, fallback = "Image generation failed. Please try again.", max = 120) {
  const raw = typeof err === "string" ? err : err?.message || String(err || "");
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
    tag: style.id === default_key ? "DEFAULT" : style.elements?.[0] || style.genre || "",
    tooltip: style.description || style.name || "",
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
export function parse_markdown(text) {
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
  for (let pass = 0; pass < 32; pass++) {
    let changed = false;
    const next = current.replace(innermost_re, (_, inner) => {
      changed = true;
      const options = inner.split("|").map((opt) => opt.trim());
      const idx = Math.min(options.length - 1, Math.max(0, Math.floor(rng() * options.length)));
      return options[idx];
    });
    current = next;
    if (!changed) break;
  }
  return current;
}

/**
 * Creates a streaming prefill-echo suppressor shared by the continuation
 * feed path and the ghostwrite/draft composer path (both in `chrono.svelte.js`).
 * The model often restates already-shown text before continuing; chunks that
 * merely echo `prose`/`think` are swallowed. With `strip_think` (default),
 * `<think>...</think>` cognition is additionally held back and only the
 * post-`</think>` prose delta is emitted — partial `<think` openers included.
 * Without it, passing chunks are forwarded verbatim after the echo check.
 *
 * @param {{ prose?: string, think?: string, strip_think?: boolean, on_emit?: ((delta: string, is_first: boolean) => void) | null }} [options={}]
 * @returns {(chunk: string) => string} handler returning the emitted delta ("" when swallowed)
 */
export function create_prefill_suppressing_writer({ prose = "", think = "", strip_think = true, on_emit = null } = {}) {
  const clean_prose = String(prose || "").trim();
  const clean_think = String(think || "").trim();
  let full_accumulated = "";
  let pre_think_emitted_len = 0;
  let post_think_emitted_len = 0;
  let has_emitted_any = false;

  return (chunk) => {
    if (!chunk) return "";

    let out_chunk = chunk;
    if (!has_emitted_any) {
      if (clean_think && out_chunk.trimStart().startsWith(clean_think)) {
        out_chunk = out_chunk.trimStart().slice(clean_think.length).trimStart();
      }
      if (clean_prose && out_chunk.trimStart().startsWith(clean_prose)) {
        out_chunk = out_chunk.trimStart().slice(clean_prose.length).trimStart();
      }
      if (!out_chunk) return "";
    }

    if (!strip_think) {
      const is_first = !has_emitted_any;
      has_emitted_any = true;
      if (typeof on_emit === "function") on_emit(out_chunk, is_first);
      return out_chunk;
    }

    full_accumulated += out_chunk;
    const close_match = /<\/think\s*>/i.exec(full_accumulated);
    if (!close_match) {
      const opened =
        /<think[\s>]/i.test(full_accumulated) || full_accumulated.trimStart() === "<" || /<t(?:h(?:i(?:n(?:k)?)?)?)?$/i.test(full_accumulated.trimEnd());
      if (opened) return "";
      const cleaned = full_accumulated.trimStart();
      const delta = cleaned.slice(pre_think_emitted_len);
      if (delta) {
        const is_first = !has_emitted_any;
        has_emitted_any = true;
        pre_think_emitted_len = cleaned.length;
        if (typeof on_emit === "function") on_emit(delta, is_first);
        return delta;
      }
      return "";
    }
    const cleaned = full_accumulated.slice(close_match.index + close_match[0].length).trimStart();
    const delta = cleaned.slice(post_think_emitted_len);
    if (delta) {
      const is_first = !has_emitted_any;
      has_emitted_any = true;
      post_think_emitted_len = cleaned.length;
      if (typeof on_emit === "function") on_emit(delta, is_first);
      return delta;
    }
    return "";
  };
}
