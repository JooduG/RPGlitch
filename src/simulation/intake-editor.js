/**
 * src/simulation/intake-editor.js
 * ============================================================================
 * 🧠 INTAKE EDITOR: LLM CLEANING & PROSE SCRUBBING (Rank 1, pure simulation)
 * ============================================================================
 *
 * Core Responsibilities:
 * - Cognition & XML cleanup (`strip_cognition_blocks`, `parse_think_block`):
 *   separates `<think>` reasoning from visible narrative
 *   and strips leaked XML/bracket artifacts.
 * - Structured JSON recovery (`safe_parse_json`): extracts and repairs JSON
 *   payloads from Caretaker and Visualizer responses.
 * - Visual prompt sanitization (`clean_image_prompts`,
 *   `sanitize_visual_text`): cleans diffusion prompts and enforces safe
 *   text at the Perchance image-generation boundary.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, no Svelte runes, no IndexedDB, no DOM.
 * - Imports only Rank 0 (`@definitions`, `@utils`). No sibling imports.
 * ============================================================================
 */

import { strip_mention_handles } from "@utils";

/**
 * Model artifact leading prefixes to strip from prose output.
 */
const MODEL_ARTIFACT_PATTERNS = [/^Mattis\.\s*Archetypes:[^\n]*\n*/i];

// [COGNITION & SANITIZATION UTILITIES]

/**
 * Strips cognition blocks (`<thinking>...</thinking>`), leaked <DYNAMICS> state blocks,
 * and model artifacts from prose.
 * @param {string | null | undefined} text - Input text.
 * @returns {string} Cleaned prose without internal thoughts.
 */
export function strip_cognition_blocks(text) {
  if (!text) return "";
  let clean = text.replace(/<(?:think|thinking)\b[^>]*>[\s\S]*?(?:<\/(?:think|thinking)\s*>|$)\r?\n?/gi, "");
  clean = clean.replace(/<\/?(?:think|thinking)\s*>/gi, "");
  clean = clean.replace(/<DYNAMICS\b[^>]*>[\s\S]*?(?:<\/DYNAMICS\s*>|$)\r?\n?/gi, "");
  clean = clean.replace(/<\/?DYNAMICS\s*>/gi, "");
  for (const pattern of MODEL_ARTIFACT_PATTERNS) {
    clean = clean.replace(pattern, "");
  }
  return clean.trim();
}

/**
 * Repairs raw control characters (literal newlines/tabs) inside JSON string
 * values so payloads with unescaped newlines (e.g. visualizer thought text)
 * still parse. Operates only inside double-quoted spans.
 * @param {string} json_text
 * @returns {string}
 */
function repair_unescaped_newlines(json_text) {
  let out = "";
  let in_string = false;
  let escaped = false;
  for (let i = 0; i < json_text.length; i++) {
    const ch = json_text[i];
    if (in_string) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === "\\") {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        in_string = false;
      } else if (ch === "\n") out += "\\n";
      else if (ch === "\r") out += "\\r";
      else if (ch === "\t") out += "\\t";
      else if (ch < " ") out += "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0");
      else out += ch;
    } else {
      out += ch;
      if (ch === '"') in_string = true;
    }
  }
  return out;
}

/**
 * Finds the balanced span starting at `start` (which must point at the open
 * bracket) respecting string literals and escapes, or returns -1 when the
 * span never closes.
 * @param {string} text
 * @param {number} start
 * @param {string} open_char
 * @param {string} close_char
 * @returns {number} index just past the matching close, or -1
 */
function find_balanced_span_end(text, start, open_char, close_char) {
  let depth = 0;
  let in_string = false;
  let escaped = false;
  for (let index = start; index < text.length; index++) {
    const char = text[index];
    if (in_string) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') in_string = false;
      continue;
    }
    if (char === '"') in_string = true;
    else if (char === open_char) depth++;
    else if (char === close_char) {
      depth--;
      if (depth === 0) return index + 1;
    }
  }
  return -1;
}

/**
 * Tries to parse one bracketed JSON span (with unescaped-newline repair as
 * the retry) starting at or after `from_index`.
 * @param {string} candidate
 * @param {string} open_char
 * @param {string} close_char
 * @param {number} from_index
 * @returns {any | null}
 */
function try_parse_json_span(candidate, open_char, close_char, from_index) {
  let search_from = from_index;
  while (search_from < candidate.length) {
    const start = candidate.indexOf(open_char, search_from);
    if (start === -1) return null;
    const end = find_balanced_span_end(candidate, start, open_char, close_char);
    if (end !== -1) {
      const sliced = candidate.slice(start, end);
      try {
        return JSON.parse(sliced);
      } catch {
        try {
          return JSON.parse(repair_unescaped_newlines(sliced));
        } catch {
          // Not JSON at this occurrence; keep scanning from the next opener.
        }
      }
    }
    search_from = start + 1;
  }
  return null;
}

/**
 * Safely parses the first JSON object or array contained within raw text/prose.
 * If prefix is supplied (e.g. from startWith), it evaluates raw with and without prefix.
 * Falls back to unescaped-newline repair before giving up.
 * Returns the parsed payload or null if no valid JSON is found.
 * @param {string | null | undefined} raw - Input string potentially containing JSON.
 * @param {object} [options={}]
 * @param {string} [options.prefix=""] - Optional prefill string (e.g. startWith) to reattach if the model continued it.
 * @returns {any | null} Parsed object/array or null.
 */
export function safe_parse_json(raw, options = {}) {
  if (!raw || typeof raw !== "string") return null;

  const prefix = typeof options === "string" ? options : options?.prefix || "";
  const candidates = [raw];
  if (prefix) {
    candidates.push(prefix + raw);
  }

  for (const candidate of candidates) {
    // Balanced-span extraction per opener occurrence: slicing first-"{" to
    // last-"}" swallows prose braces (`note {x} {"a":1}`) and fails outright,
    // while stopping at the first span misses the real payload entirely.
    const object_payload = try_parse_json_span(candidate, "{", "}", 0);
    if (object_payload !== null) return object_payload;
    const array_payload = try_parse_json_span(candidate, "[", "]", 0);
    if (array_payload !== null) return array_payload;
  }

  return null;
}

/**
 * Extracts `<think>` blocks from text, reconciling an optional startWith
 * prefill first (unified with the old `extract_think_and_body`).
 * Handles partial tags during streaming and merges multiple blocks cleanly.
 *
 * @param {string|null|undefined} raw - Raw model output
 * @param {string} [start_with=""] - The startWith prefix sent to transport
 * @returns {{ think: string, prose: string }}
 */
export function parse_think_block(raw, start_with = "") {
  if (!raw || typeof raw !== "string") {
    return { think: "", prose: "" };
  }

  let text = raw;
  const text_lower = text.toLowerCase();

  // Reconcile startWith prefill if stripped by transport or echoed by the model.
  if (start_with && !text_lower.includes("<think>")) {
    if (text_lower.includes("</think>")) {
      text = `${start_with}${text}`;
    } else if (start_with.toLowerCase().includes("<think>")) {
      text = `${start_with}</think>\n${text}`;
    }
  } else if (start_with && !text.trimStart().toLowerCase().startsWith("<think>")) {
    text = `${start_with}${text}`;
  }

  const think_accumulator = [];

  // 1. Match and extract closed <think>...</think> blocks
  const closed_think_regex = /<think>([\s\S]*?)<\/think>/gi;
  let match;
  while ((match = closed_think_regex.exec(text)) !== null) {
    const raw_block = match[1].replace(/<\/?think>/gi, "").trim();
    if (raw_block) {
      think_accumulator.push(raw_block);
    }
  }

  // Clean closed <think>...</think> blocks from content
  let content = text.replace(/<think>[\s\S]*?<\/think>/gi, "");

  // 2. Check for an unclosed partial block (streaming)
  const think_openers = (text.match(/<think>/gi) || []).length;
  const think_closers = (text.match(/<\/think>/gi) || []).length;

  if (think_openers > think_closers) {
    const lower_text = text.toLowerCase();
    const last_think_index = lower_text.lastIndexOf("<think>");
    if (last_think_index !== -1) {
      const partial_think = text
        .slice(last_think_index)
        .replace(/<\/?think>/gi, "")
        .trim();
      if (partial_think) {
        think_accumulator.push(partial_think);
      }
      // Truncate the already-cleaned content (closed blocks removed above),
      // not the original text, so extracted blocks never reappear as prose.
      const partial_index = content.toLowerCase().lastIndexOf("<think>");
      if (partial_index !== -1) {
        content = content.slice(0, partial_index);
      }
    }
  }

  const think_string = think_accumulator.length > 0 ? think_accumulator.join("\n\n") : "";
  // Stray orphan close/open tags (a lone "</think>" with no opener) survive
  // both extraction passes above; strip them so markup never reaches prose.
  const cleaned_content = content.replace(/<\/?(?:think|thinking)\s*>/gi, "").trim();

  return { think: think_string || "", prose: cleaned_content };
}

// [TEXT CLEANING & PROSE NORMALIZATION]

/**
 * Removes <image_prompt> tags, <image> tags, and Markdown images from text.
 *
 * @param {string|null|undefined} text
 * @returns {string}
 */
export function clean_image_prompts(text) {
  if (!text) return "";
  let clean = text.replace(/<image_prompt>[\s\S]*?<\/image_prompt>/gi, "");
  clean = clean.replace(/<image>[\s\S]*?<\/image>/gi, "");
  clean = clean.replace(/!\[.*?\]\(.*?\)/g, "");
  return clean.trim();
}

const VISUAL_JSON_PROMPT_RE = /"prompt"\s*:\s*"((?:[^"\\]|\\.)*)"/i;

function unescape_visual_json_value(value) {
  return String(value || "")
    .replace(/\\\\/g, "\u0000")
    .replace(/\\"/g, '"')
    .replace(/\\n/g, "\n")
    .split(String.fromCharCode(0))
    .join("\\");
}

/** True when text still carries visualizer JSON structure instead of prose. */
function looks_like_visual_json(text) {
  const t = String(text || "");
  return t.includes("_thought_process") || /"prompt"\s*:/i.test(t);
}

/**
 * Rescues image prose out of a persisted raw-JSON blob.
 * Returns the input unchanged when it is already prose.
 */
function rescue_visual_prose(text) {
  const t = String(text || "");
  if (!looks_like_visual_json(t)) return t;
  const full = VISUAL_JSON_PROMPT_RE.exec(t);
  if (full && full[1]) {
    const prose = unescape_visual_json_value(full[1]).trim();
    if (prose && !looks_like_visual_json(prose)) return prose;
  }
  return "";
}

/**
 * Preserves only balanced, non-nested `{...}` spans that contain at least one
 * `|` and no `[`/`]` characters. Stray `}` and unclosed `{` are dropped in
 * place so later well-formed alternations survive; invalid balanced spans
 * (pipe-less, nested, or bracket-bearing) have their `{`/`}` stripped while
 * keeping inner prose.
 * @param {string} text
 * @returns {string}
 */
function strip_malformed_braces(text) {
  let out = "";
  for (let i = 0; i < text.length;) {
    const ch = text[i];
    if (ch === "}") {
      i += 1;
      continue;
    }
    if (ch !== "{") {
      out += ch;
      i += 1;
      continue;
    }
    let depth = 1;
    let nested = false;
    let has_pipe = false;
    let has_bracket = false;
    let j = i + 1;
    for (; j < text.length && depth > 0; j += 1) {
      const c = text[j];
      if (c === "{") {
        depth += 1;
        nested = true;
      } else if (c === "}") {
        depth -= 1;
      } else if (c === "|") {
        has_pipe = true;
      } else if (c === "[" || c === "]") {
        has_bracket = true;
      }
    }
    if (depth > 0) {
      i += 1;
      continue;
    }
    const span = text.slice(i, j);
    out += has_pipe && !nested && !has_bracket ? span : span.replace(/[{}]/g, "");
    i = j;
  }
  return out;
}

/**
 * Makes prompt text safe for Perchance's template-evaluating image plugin:
 * rescues prose out of JSON-shaped leftovers, strips image-prompt artifacts,
 * removes '@' prefixes from @TARGET-style tokens, preserves balanced flat
 * `{A|B}` alternations (evaluated natively by Perchance per generation),
 * and strips `[KEY: ...]` wrappers, all `[`/`]` (bracket expressions crash
 * evaluation to `(syntax error)`), and any unbalanced, nested, bracket-bearing,
 * or pipe-less braces (an unbalanced `{` kills the entire prompt).
 */
export function sanitize_visual_text(text) {
  return strip_malformed_braces(strip_mention_handles(clean_image_prompts(rescue_visual_prose(text))))
    .replace(/\[[A-Z][A-Z0-9_]*:\s*/g, "")
    .replace(/[[\]]/g, "")
    .replace(/,\s*\./g, ",")
    .replace(/\.\s*,/g, ",")
    .trim();
}
