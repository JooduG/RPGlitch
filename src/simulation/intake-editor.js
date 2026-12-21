/**
 * src/simulation/intake-editor.js
 * ============================================================================
 * 🧠 INTAKE EDITOR: LLM CLEANING & PROSE SCRUBBING (Rank 1, pure simulation)
 * ============================================================================
 *
 * Core Responsibilities:
 * - Cognition & XML cleanup (`strip_cognition_blocks`, `parse_think_block`,
 *   `sanitize_llm`): separates `<think>` reasoning from visible narrative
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
  let clean = text.replace(/<think\b[^>]*>[\s\S]*?(?:<\/think\s*>|$)\r?\n?/gi, "");
  clean = clean.replace(/<\/think\s*>/gi, "");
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
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");

    if (start !== -1 && end !== -1 && end > start) {
      const sliced = candidate.slice(start, end + 1);
      try {
        return JSON.parse(sliced);
      } catch (_) {
        try {
          return JSON.parse(repair_unescaped_newlines(sliced));
        } catch (_) {
          // Continue to array check or next candidate
        }
      }
    }

    const arr_start = candidate.indexOf("[");
    const arr_end = candidate.lastIndexOf("]");
    if (arr_start !== -1 && arr_end !== -1 && arr_end > arr_start) {
      try {
        return JSON.parse(candidate.slice(arr_start, arr_end + 1));
      } catch (_) {
        // Continue to next candidate
      }
    }
  }

  return null;
}

/**
 * Strips code fences, stray outer quotes, and conversational filler prefixes from LLM output.
 * Preserves `<think>` blocks for DevMode telemetry and database persistence.
 * @param {string} text
 * @returns {string}
 */
export function sanitize_llm(text) {
  if (!text) return "";

  // 1. Strip conversational filler and code fences
  let out = text
    .replace(/^(here is|sure|certainly|i can help|enhanced text:|the enhanced text).*?:/i, "")
    .replace(/^\s*```.*?[\r\n]/gm, "")
    .replace(/```\s*$/gm, "")
    .trim();

  // 2. Outer-quote cleanup: strip leading unmatched quote without destroying trailing dialogue quotes
  if (out.length > 1) {
    const first = out[0];
    if ((first === '"' || first === "'") && out[out.length - 1] !== first) {
      out = out.slice(1).trim();
    }
  }

  return out;
}

/**
 * Extracts `<think>` blocks from text, reconciling an optional startWith
 * prefill first (unified with the old `extract_think_and_body`).
 * Handles partial tags during streaming and merges multiple blocks cleanly.
 *
 * @param {string|null|undefined} raw - Raw model output
 * @param {string} [start_with=""] - The startWith prefix sent to transport
 * @returns {{ think: string, prose: string, content: string }} `content` aliases `prose`.
 */
export function parse_think_block(raw, start_with = "") {
  if (!raw || typeof raw !== "string") {
    return { think: "", prose: "", content: "" };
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
      content = text.slice(0, last_think_index);
    }
  }

  const think_string = think_accumulator.length > 0 ? think_accumulator.join("\n\n") : "";
  const cleaned_content = content.trim();

  return { think: think_string || "", prose: cleaned_content, content: cleaned_content };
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
const VISUAL_JSON_NEG_RE = /"negative(?:Prompt|_prompt)"\s*:\s*"((?:[^"\\]|\\.)*)"/i;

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
  return t.includes("_thought_process") || /"(negative_?prompt|prompt)"\s*:/i.test(t);
}

/**
 * Rescues image prose out of a persisted raw-JSON blob (or a fragment of one
 * whose opener was stripped upstream - prose then runs up to the negative
 * key). Returns the input unchanged when it is already prose.
 */
function rescue_visual_prose(text) {
  const t = String(text || "");
  if (!looks_like_visual_json(t)) return t;
  const full = VISUAL_JSON_PROMPT_RE.exec(t);
  if (full && full[1]) {
    const prose = unescape_visual_json_value(full[1]).trim();
    if (prose && !looks_like_visual_json(prose)) return prose;
  }
  const neg = VISUAL_JSON_NEG_RE.exec(t);
  if (neg && typeof neg.index === "number") {
    const head = unescape_visual_json_value(t.slice(0, neg.index))
      .replace(/["\s,]+$/, "")
      .trim();
    if (head && !looks_like_visual_json(head)) return head;
  }
  return "";
}

/**
 * Makes prompt text safe for the template-evaluating image plugin: rescues
 * prose out of JSON-shaped leftovers, strips image-prompt artifacts, removes
 * '@' prefixes from @TARGET-style tokens (preserving the entity/target name),
 * then drops `{`/`}`/`[`/`]` (which would otherwise be parsed as template
 * syntax and throw).
 */
export function sanitize_visual_text(text) {
  return strip_mention_handles(clean_image_prompts(rescue_visual_prose(text)))
    .replace(/\[[A-Z][A-Z0-9_]*:\s*/g, "")
    .replace(/[{}[\]]/g, "")
    .replace(/,\s*\./g, ",")
    .replace(/\.\s*,/g, ",")
    .trim();
}
