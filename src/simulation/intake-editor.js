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
 *   payloads from Director, Caretaker, and Visualizer responses.
 * - Prose detox (`clean_generated_prose`): applies `DETOX_RULES` from
 *   `@definitions` (detoxicon.js) to scrub AI-isms and cliché phrasing.
 * - Visual prompt sanitization (`clean_image_prompts`,
 *   `sanitize_visual_text`): cleans diffusion prompts and enforces safe
 *   text at the Perchance image-generation boundary.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, no Svelte runes, no IndexedDB, no DOM.
 * - Imports only Rank 0 (`@definitions`, `@utils`). No sibling imports.
 * ============================================================================
 */

import { DETOX_RULES } from "@definitions";
import { match_case, stable_pick, strip_mention_handles } from "@utils";

/**
 * Model artifact leading prefixes to strip from prose output.
 */
const MODEL_ARTIFACT_PATTERNS = [/^Mattis\b(?:\.\s*Archetypes:[^\n]*\n*|\.|:|\s)*/i];

// ============================================================================
// [COGNITION & SANITIZATION UTILITIES]
// ============================================================================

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
    // If the mock/model returned raw output without any <think> tags, check if it's pure prose/body.
    // Only prepend start_with if the output already looks like it was continuing mid-stream, or close the think tag.
    if (text_lower.includes("</think>")) {
      text = `${start_with}${text}`;
    } else {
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

// ============================================================================
// [PROSE DETOX ENGINE]
// ============================================================================

/**
 * Selects an appropriate replacement token matching suffix conjugation and casing.
 */
function pick_replacement(match, pool, offset = 0, prefix = "", suffix = "", key_hint = "") {
  if (!pool) return match;

  if (typeof pool === "string") {
    const rep = match_case(match, pool);
    return (
      prefix ? `${prefix} ${rep}`
      : suffix ? `${rep} ${suffix}`
      : rep
    );
  }

  let target_pool = pool;
  const has_conjugations =
    !Array.isArray(pool) &&
    (pool.ed !== undefined ||
      pool.ing !== undefined ||
      pool.s !== undefined ||
      pool.es !== undefined ||
      pool.med !== undefined ||
      pool.ming !== undefined ||
      pool.ly !== undefined ||
      pool[""] !== undefined);

  if (has_conjugations) {
    const hint = (key_hint || "").toLowerCase();
    if (pool[hint] !== undefined) {
      target_pool = pool[hint];
    } else {
      const suffix_match = match.match(/(med|ming|ing|ed|es|ly|s)$/i);
      const suffix_key = (suffix_match ? suffix_match[0] : "").toLowerCase();
      target_pool = pool[suffix_key] || pool[""] || pool;
    }
  }

  const active_list = Array.isArray(target_pool) ? target_pool : [];
  if (!active_list.length) return match;

  const rep = match_case(match, stable_pick(active_list, match, offset));
  return (
    prefix ? `${prefix} ${rep}`
    : suffix ? `${rep} ${suffix}`
    : rep
  );
}

/**
 * Intercepts and scrubs clichéd AI tropes and purple prose from text.
 * Canonical prose-cleaning entry point (formerly `detox_prose`).
 * @param {string | null | undefined} raw_text - Raw incoming narrative prose.
 * @param {Array<any> | null} [custom_rules=null] - Optional override rule set.
 * @returns {string} Cleaned prose.
 */

/**
 * Applies `fn` to double-quote-excluded prose segments only, leaving
 * quoted dialogue (character voice) untouched by narrator-tic scrubbing.
 */
function apply_outside_quotes(text, fn) {
  const parts = String(text).split(/("[^"]*")/g);
  for (let i = 0; i < parts.length; i += 2) parts[i] = fn(parts[i]);
  return parts.join("");
}

export function clean_generated_prose(raw_text, custom_rules = null) {
  if (!raw_text || typeof raw_text !== "string") return "";

  const rules_to_run = custom_rules || DETOX_RULES;

  let clean_text = raw_text;

  for (const rule_item of rules_to_run) {
    clean_text = clean_text.replace(rule_item.pattern, (match, p1, ...args) => {
      const offset = args[args.length - 2];
      if (typeof rule_item.replace === "function") {
        return rule_item.replace(match, p1, ...args);
      }
      const prefix = rule_item.keep_prefix ? p1 : "";
      const suffix = rule_item.keep_suffix ? p1 : "";
      const key_hint = typeof p1 === "string" ? p1 : "";
      return pick_replacement(match, rule_item.replace, offset, prefix, suffix, key_hint);
    });
  }

  // --------------------------------------------------------------------------
  // Structural Pattern Detox (Sentence-Level AI Formulas)
  // --------------------------------------------------------------------------

  // 1. Denial-then-Affirmation Formula ("X didn't just Y, it Z'd" -> "X Z'd")
  clean_text = clean_text.replace(
    /\b(?:the\s+)?([A-Za-z0-9_-]+)\s+(?:didn't|did not|wasn't|was not)\s+just\s+([^,;.]+)[,;.]?\s*(?:it|he|she|they)?\s*(?:simply|instead|was|did|became)?\s+([^.!?]+)/gi,
    (match, subject, _negated, affirmative) => {
      if (!subject || !affirmative) return match;
      return `${subject} ${affirmative.trim()}`;
    },
  );

  // 2. Self-Answering Dialogue ("Tomato? What's that, some sort of red fruit...?" -> "Tomato...")
  clean_text = clean_text.replace(/\b([A-Z][a-z0-9_-]+)\?\s*What(?:'s| is)\s+that,\s+some\s+sort\s+of\s+[^?]+\?\s*/gi, (_match, word) => `${word}... `);

  // 3. Binary Comparison Cliché ("felt less like a sanctuary and more like a cage" -> "felt like a cage")
  clean_text = clean_text.replace(
    /\b(felt|was|seemed)\s+less\s+like\s+([^,;.]+?)\s+and\s+more\s+like\s+([^,;.!?]+)/gi,
    (match, verb, _first_noun, second_noun) => {
      if (!verb || !second_noun) return match;
      return `${verb} like ${second_noun.trim()}`;
    },
  );

  // 4. Syntactical Antithesis Formulas ("It wasn't fear, it was exhaustion." -> "It was exhaustion.")
  // Narration only: quoted dialogue is character voice, not narrator tic.
  clean_text = apply_outside_quotes(clean_text, (segment) =>
    segment.replace(
      /\b(it|this|that)\s+(?:wasn['’]t|was not|is not|isn['’]t)\s+([^,;.]+)[,;]\s*(it|this|that)\s+(was|is)\s+([^.!?]+)/gi,
      (match, _first_subj, _negated, second_subj, copula, affirmative) => {
        if (!affirmative) return match;
        const normalized_subj = /^[A-Z]/.test(match) ? match_case(match[0], second_subj.toLowerCase()) : second_subj.toLowerCase();
        return `${normalized_subj} ${copula.toLowerCase()} ${affirmative.trim()}`;
      },
    ),
  );

  // 5. Categorical/Superlative Corrections ("That's not just a wound, that's an infection" -> "That's an infection")
  clean_text = clean_text.replace(
    /\b(?:that's|that is|it's|it is)\s+not\s+(?:just\s+)?(?:a\s+|an\s+)?([^,;.]+)[,;]\s*(?:that's|it's|that is|it is)\s+/gi,
    (match) => (/^[A-Z]/.test(match) ? "That is " : "that is "),
  );

  // 6. Parenthetical / Clause Antithesis ("not a desire, I tell myself, but a professional appreciation" -> "a professional appreciation")
  clean_text = clean_text.replace(
    /\bnot\s+(?:a\s+|an\s+)?([a-z0-9_-]+)[,;]\s*(?:(?:I|he|she|we|they)\s+(?:tell|tells|told|remind|reminds|reminded|say|says|said)\s+(?:myself|himself|herself|themselves)[,;]\s*)?but\s+(?:a\s+|an\s+)?/gi,
    (match) => {
      // Preserve leading capitalization if original matched sentence start
      return /^[A-Z]/.test(match) ? "A " : "a ";
    },
  );

  // 7. Dangling Significance Participial Clause (", underscoring/highlighting/cementing/serving as ...")
  clean_text = clean_text.replace(/,\s*(?:highlighting|underscoring|cementing|signaling|exemplifying|reflecting)\s+[^.!?]+([.!?])/gi, "$1");

  // 8. Rhetorical False Contrast ("It's not just a tool - it's a movement" -> "It is a movement.")
  clean_text = clean_text.replace(
    /\b(?:it's|it is)\s+not\s+just\s+(?:a\s+|an\s+)?[^,;.—–]+\s*[,;.—–]\s*(?:it's|it is)\s+(?:a\s+|an\s+)?([^.!?]+)/gi,
    (match, rest) => {
      const lead = /^[A-Z]/.test(match) ? "It is" : "it is";
      const article = /^[aeiou]/i.test((rest || "").trim()) ? "an" : "a";
      return `${lead} ${article} ${rest}`;
    },
  );

  // 9. Em-Dash & En-Dash Punctuation Normalizer
  // Converts spaced parenthetical dashes ("He left — and returned") to commas.
  // Whitespace is required on BOTH sides, so interrupted dialogue ("Wait—",
  // "Wait— she"), intra-word coinages ("over—caffeinated"), and ranges
  // ("2020–2024") are preserved.
  clean_text = clean_text.replace(/([A-Za-z0-9])\s+[—–]\s+([A-Za-z0-9])/g, "$1, $2");

  // 10. Throat-Clearing "Quietly [Verb]" Filter
  clean_text = clean_text.replace(/\bquietly\s+(stepped|walked|said|spoke|looked|watched|turned|reached|stood)\b/gi, "$1");

  // 11. Cliché Abstractions ("a testament to", "a symphony / tapestry / dance of")
  clean_text = clean_text.replace(/\ba\s+testament\s+to\s+/gi, "proof of ");
  clean_text = clean_text.replace(/\ba\s+(?:symphony|tapestry|dance)\s+of\s+/gi, "a mix of ");

  // 12. Tier 1 Constructions & Stock Syntactic Formulas
  // "not quite X, more like Y" -> "more like Y"
  clean_text = clean_text.replace(/\bnot\s+quite\s+[^.!?\n;]{1,44}?,\s*(?:more\s+like|more\s+a)\s+([^.!?]+)/gi, (match, target) => {
    if (!target) return match;
    return /^[A-Z]/.test(match) ? `More like ${target.trim()}` : `more like ${target.trim()}`;
  });

  // "not X; she Y" -> "she Y" (clause/sentence-initial "not" only, never after auxiliary verbs)
  clean_text = clean_text.replace(
    /(^|[.!?\n,]\s*)not\s+(?:a\s+|an\s+|the\s+|so\s+|too\s+)?[^.!?\n;]{1,44};\s*(she|he|they|it|that|this|there|I|you)\b/gi,
    (match, boundary, pronoun) => {
      const rest = match.slice(boundary.length);
      const cased = /^[A-Z]/.test(rest) ? match_case(rest, pronoun) : pronoun;
      return `${boundary}${cased}`;
    },
  );

  // "she didn't X; she Y" -> "she Y"
  clean_text = clean_text.replace(
    /\b(?:she|he|they|I|you)\s+(?:didn'?t|doesn'?t|hadn'?t|wasn'?t|isn'?t|won'?t)\s+[^.!?\n;]{1,60};\s*(she|he|they|it|I|you)\b/gi,
    (match, pronoun) => {
      return /^[A-Z]/.test(match) ? match_case(match, pronoun) : pronoun;
    },
  );

  // "the air grew thick" -> "the room went quiet" / "the room was still"
  clean_text = clean_text.replace(/\bthe\s+air\s+(?:grew|went|turned|had\s+turned|was)\s+thick\b/gi, (match) => match_case(match, "the room went quiet"));
  clean_text = clean_text.replace(/\bair\s+(?:grew|went|turned|had\s+turned|was)\s+thick\b/gi, (match) => match_case(match, "room went quiet"));

  // Naming the subtext ("a gesture of ownership", "a display of dominance", etc.)
  clean_text = clean_text.replace(/,\s*(?:a\s+|an\s+)?(?:gesture|act|display|show|performance)\s+of\s+(?:ownership|dominance|possession|control)\b/gi, "");

  return clean_text;
}

// ============================================================================
// [VISUAL PROMPT SCRUBBING]
// ============================================================================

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

/**
 * Extracts the visual prompt + negative prompt out of visualizer JSON
 * (full blob or decapitated fragment). Returns trimmed strings, "" when absent.
 * Single home for the salvage previously duplicated in steps.js.
 * @param {string | null | undefined} source
 * @returns {{ prompt: string, negative_prompt: string }}
 */
export function extract_visual_json_prompts(source) {
  const text = String(source || "");
  const prompt_match = VISUAL_JSON_PROMPT_RE.exec(text);
  const negative_match = VISUAL_JSON_NEG_RE.exec(text);
  return {
    prompt: prompt_match?.[1] ? unescape_visual_json_value(prompt_match[1]).trim() : "",
    negative_prompt: negative_match?.[1] ? unescape_visual_json_value(negative_match[1]).trim() : "",
  };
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
    .replace(/[{}[\]]/g, "")
    .replace(/,\s*\./g, ",")
    .replace(/\.\s*,/g, ",")
    .trim();
}
