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
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, no Svelte runes, no IndexedDB, no DOM.
 * - Imports only Rank 0 (`@utils`) and siblings (`./intake-editor.js`,
 *   `./brackets.js`). No cycles.
 * ============================================================================
 */

import { sanitize } from "@utils";
import MarkdownIt from "markdown-it";
import { format_tagged_fields } from "./brackets.js";
import { clean_image_prompts, parse_think_block } from "./intake-editor.js";

// Prose Rendering Pipeline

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
  let code_depth = 0;

  for (let i = 0; i < parts.length; i++) {
    if (parts[i].startsWith("<")) {
      const tag_match = /^<\/?(code|pre)\b/i.exec(parts[i]);
      if (tag_match) {
        code_depth = Math.max(0, code_depth + (parts[i].startsWith("</") ? -1 : 1));
      }
      continue;
    }
    if (code_depth > 0) continue;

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
function render_think_html(raw_think) {
  if (!raw_think || !String(raw_think).trim()) return null;
  return sanitize(markdown.render(String(raw_think)).trim());
}

/**
 * Master parser running image prompt stripping, think extraction,
 * markdown rendering, sanitization, and dialogue quote wrapping.
 * @param {string | null | undefined} raw_text
 * @returns {{ displayText: string, think: string | null, rawThink: string | null, plainText: string }}
 */
export function parse_message(raw_text) {
  let text = clean_image_prompts(raw_text || "");
  const { prose, think } = parse_think_block(text);

  text = String(prose || "")
    .replace(/\[(?:covert|secret|private|hidden)\s*:[^\]]*(?:\]|$)/gi, "")
    .replace(/[ \t]{2,}/g, " ");
  text = format_tagged_fields(text, { see_hidden: "none" });

  const rendered = wrap_dialogue(sanitize(markdown.render(text).trim()));
  return { displayText: rendered, think: render_think_html(think), rawThink: think || null, plainText: text };
}
