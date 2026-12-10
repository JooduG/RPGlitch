/**
 * src/simulation/proofreader.js
 * ============================================================================
 * 🎙️ PROOFREADER: DB→UI MESSAGE RENDERING (Rank 1, pure simulation)
 * ============================================================================
 *
 * Core Responsibilities:
 * - Structured message parsing (`parse_message`): extracts role, body, and
 *   cognition segments from raw transcript/LLM message strings.
 * - Cognition block HTML formatting (`render_think_html`): renders `<think>`
 *   reasoning blocks into safe display markup.
 * - Re-export of `DETOX_RULES` (lexicon lives in `@definitions`, detoxicon.js).
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, no Svelte runes, no IndexedDB, no DOM.
 * - Imports only Rank 0 (`@utils`), siblings (`./intake-editor.js`,
 *   `./brackets.js`), and `@definitions` (`DETOX_RULES` re-export). No cycles.
 * ============================================================================
 */

import { sanitize } from "@utils";
import MarkdownIt from "markdown-it";
import { format_tagged_fields } from "./brackets.js";
import { clean_generated_prose, clean_image_prompts, parse_think_block } from "./intake-editor.js";

export { DETOX_RULES } from "@definitions";

// ============================================================================
// Prose Rendering & Detox Pipeline
// ============================================================================

const markdown = new MarkdownIt({ html: false, breaks: true, linkify: true });

/**
 * Stateful parser wrapping text inside double quotes with `<span class="dialogue">`.
 * Decodes `&quot;` / `&apos;` safely on text nodes only (never on HTML tag attributes).
 * @param {string} html
 * @returns {string}
 */
function wrap_dialogue(html) {
  if (!html) return "";
  const parts = html.split(/(<[^>]+>)/);
  let in_quote = false;

  for (let i = 0; i < parts.length; i++) {
    if (parts[i].startsWith("<")) continue;

    const text = parts[i].replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    let new_text = "";
    let last_index = 0;

    for (let j = 0; j < text.length; j++) {
      if (text[j] === '"') {
        new_text += text.substring(last_index, j);
        new_text += in_quote ? "&rdquo;</span>" : '<span class="dialogue">&ldquo;';
        in_quote = !in_quote;
        last_index = j + 1;
      }
    }
    parts[i] = new_text + text.substring(last_index);
  }

  return parts.join("") + (in_quote ? "</span>" : "");
}

/**
 * Lightweight think-block markdown renderer (skips image-prompt & dialogue passes).
 * @param {string | null | undefined} raw_think
 * @returns {string | null}
 */
export function render_think_html(raw_think) {
  if (!raw_think || !String(raw_think).trim()) return null;
  const detoxed = clean_generated_prose(String(raw_think));
  return sanitize(markdown.render(detoxed).trim());
}

/**
 * Master parser running image prompt stripping, think extraction, cliché detox,
 * markdown rendering, sanitization, and dialogue quote wrapping.
 * @param {string | null | undefined} raw_text
 * @returns {{ displayText: string, think: string | null, rawThink: string | null, detoxedText: string }}
 */
export function parse_message(raw_text) {
  let text = clean_image_prompts(raw_text || "");
  const { content, think } = parse_think_block(text);

  text = clean_generated_prose(content)
    .replace(/\[(?:covert|secret|private|hidden)\s*:[^\]]*\]/gi, "")
    .replace(/«(?:covert|secret|private|hidden)(?::[^»]*)?»/gi, "")
    .replace(/[ \t]{2,}/g, " ");
  text = format_tagged_fields(text, { see_hidden: "none" });

  const rendered = wrap_dialogue(sanitize(markdown.render(text).trim()));
  return { displayText: rendered, think: render_think_html(think), rawThink: think || null, detoxedText: text };
}
