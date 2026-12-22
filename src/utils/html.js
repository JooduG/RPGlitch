/**
 * @file src/utils/html.js
 * DOMPurify XSS sanitization, HTML entity decoding, and readable plain-text extraction.
 */

import DOMPurify from "dompurify";
import { as_string, truncate_at_word } from "./text.js";

/**
 * Sanitizes dirty HTML and returns a safe HTML string.
 * @param {any} dirty
 * @returns {string}
 */
export function sanitize(dirty) {
  if (typeof window === "undefined") return escape_plain_text(regex_html_to_text(String(dirty ?? "")));
  return DOMPurify.sanitize(dirty, { RETURN_DOM_FRAGMENT: false, SANITIZE_DOM: true, SANITIZE_NAMED_PROPS: true });
}

/**
 * Sanitizes dirty HTML and returns a safe DocumentFragment.
 * @param {any} dirty
 * @returns {DocumentFragment | any}
 */
export function sanitize_to_fragment(dirty) {
  if (typeof window === "undefined") return escape_plain_text(regex_html_to_text(String(dirty ?? "")));
  return DOMPurify.sanitize(dirty, { RETURN_DOM_FRAGMENT: true, SANITIZE_DOM: true, SANITIZE_NAMED_PROPS: true });
}

/**
 * Escapes plain text for safe interpolation as HTML content.
 * @param {string} text
 * @returns {string}
 */
function escape_plain_text(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Element tags treated as block boundaries when extracting text from HTML.
 * @type {ReadonlySet<string>}
 */
export const BLOCK_LEVEL_TAGS = Object.freeze(
  new Set([
    "address",
    "article",
    "aside",
    "blockquote",
    "dd",
    "div",
    "dl",
    "dt",
    "figcaption",
    "figure",
    "footer",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "header",
    "hr",
    "li",
    "main",
    "ol",
    "p",
    "pre",
    "section",
    "table",
    "tr",
    "ul",
  ]),
);

/**
 * Tag names whose entire subtree is stripped as non-content chrome.
 * @type {readonly string[]}
 */
export const NOISE_SELECTORS = Object.freeze([
  "script",
  "style",
  "noscript",
  "template",
  "svg",
  "canvas",
  "iframe",
  "object",
  "embed",
  "form",
  "button",
  "input",
  "select",
  "textarea",
  "nav",
  "aside",
]);

/**
 * Depth-aware noise-subtree stripper for the regex fallback extractor.
 * A lazy paired-tag regex stops at the FIRST close tag, so nested same-name
 * noise elements (`<script>a<script>b</script>LEAKED</script>`) leak their
 * inner text. This scanner counts same-tag nesting depth and drops the whole
 * subtree; text is emitted only while no noise subtree is open.
 * @param {string} html
 * @returns {string}
 */
function strip_noise_tag_subtrees(html) {
  const noise_tags = new Set(NOISE_SELECTORS);
  // Void elements never have a subtree or close tag; drop the tag alone
  // instead of opening a depth that would swallow the rest of the document.
  const void_tags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
  const tag_re = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g;
  let output = "";
  let last_index = 0;
  /** @type {Map<string, number>} */
  const depth_by_tag = new Map();
  let match;
  while ((match = tag_re.exec(html)) !== null) {
    const tag_name = match[1].toLowerCase();
    const is_noise = noise_tags.has(tag_name);
    const is_close = match[0].startsWith("</");
    const is_self_closing = /\/\s*>$/.test(match[0]);
    const open_depth = [...depth_by_tag.values()].reduce((sum, depth) => sum + depth, 0);
    if (open_depth === 0) output += html.slice(last_index, match.index);
    if (is_noise && !is_self_closing && !void_tags.has(tag_name)) {
      const depth = depth_by_tag.get(tag_name) || 0;
      depth_by_tag.set(tag_name, Math.max(0, depth + (is_close ? -1 : 1)));
    }
    last_index = match.index + match[0].length;
  }
  const open_depth = [...depth_by_tag.values()].reduce((sum, depth) => sum + depth, 0);
  if (open_depth === 0) output += html.slice(last_index);
  return output;
}

const NAMED_ENTITIES = Object.freeze({
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&hellip;": "…",
  "&mdash;": "-",
  "&ndash;": "–",
});

/**
 * Decodes numeric (decimal and hex) and standard typographic HTML entities.
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function decode_html_entities(text) {
  text = as_string(text);

  return text
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex) => {
      const code = parseInt(hex, 16);
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_match, dec) => {
      const code = Number(dec);
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&(?:nbsp|amp|lt|gt|quot|apos|hellip|mdash|ndash);/gi, (match) => NAMED_ENTITIES[match.toLowerCase()] ?? match);
}

/**
 * Recursively walks a DOM node tree, emitting text with block-level newlines.
 * @param {Node} root
 * @returns {string}
 */
function dom_to_text(root) {
  let output = "";

  /** @param {Node} node */
  function walk(node) {
    if (node.nodeType === 3) {
      output += node.textContent || "";
      return;
    }
    if (node.nodeType !== 1) return;

    const tag = /** @type {string} */ (node.nodeName).toLowerCase();
    if (tag === "br" || tag === "hr") {
      output += "\n";
      return;
    }

    const is_block = BLOCK_LEVEL_TAGS.has(tag);
    if (is_block) output += "\n";

    for (const child of node.childNodes) {
      walk(child);
    }

    if (is_block) output += "\n";
  }

  walk(root);
  return output;
}

/**
 * Regex fallback text extractor for headless environments lacking DOMParser.
 * @param {string} html
 * @returns {string}
 */
function regex_html_to_text(html) {
  return strip_noise_tag_subtrees(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<hr\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|blockquote|h[1-6]|tr|pre|table|ul|ol|dl|dd|dt|section|article|figure|figcaption)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ");
}

/**
 * Converts raw HTML into clean, readable plain text.
 * @param {string | null | undefined} html
 * @param {{ max_chars?: number }} [options={}]
 * @returns {string}
 */
export function html_to_plain_text(html, options = {}) {
  if (typeof html !== "string" || !html.trim()) return "";

  const max_chars = options.max_chars || 0;
  let text;

  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(html, "text/html");
    for (const selector of NOISE_SELECTORS) {
      doc.body.querySelectorAll(selector).forEach((node) => node.remove());
    }
    text = decode_html_entities(dom_to_text(doc.body));
  } else {
    text = decode_html_entities(regex_html_to_text(html));
  }

  text = text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (max_chars > 0 && text.length > max_chars) {
    return truncate_at_word(text, max_chars, { ellipsis: "…", reserve_ellipsis: true, min_bound_ratio: 0.5, strip_trailing_punctuation: true });
  }

  return text;
}
