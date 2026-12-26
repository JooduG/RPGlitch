/**
 * @file src/utils/dom.js
 * Browser DOM utilities: boot error hardening, CSS token hydration & computed
 * resolvers, and blob downloads.
 */

import { TOKENS } from "./tokens.js";

// 1. Boot Hardening & Theme Hydration

const RESIZE_OBSERVER_LOOP_PATTERN = "ResizeObserver loop";
const PERCHANCE_FRAME_ERROR_PATTERNS = ["Symbol", "numActualScriptLines"];
let environment_hardening_installed = false;

/**
 * @param {any} target
 * @returns {boolean}
 */
function is_resize_observer_loop_notice(target) {
  if (!target) return false;
  try {
    const candidates = [target.message, target.reason, target.error?.message, target];
    return candidates.some((candidate) => candidate != null && String(candidate).includes(RESIZE_OBSERVER_LOOP_PATTERN));
  } catch {
    return false;
  }
}

/**
 * @param {any} target
 * @returns {boolean}
 */
function is_perchance_frame_error(target) {
  if (!target) return false;
  try {
    const message = target.message ? String(target.message) : String(target);
    return PERCHANCE_FRAME_ERROR_PATTERNS.some((pattern) => message.includes(pattern));
  } catch {
    return false;
  }
}

/**
 * Installs error and rejection guards to suppress benign ResizeObserver loop
 * notices and Perchance iframe sandbox artifacts. Invoked once at boot.
 */
export function install_environment_hardening() {
  if (typeof window === "undefined" || environment_hardening_installed) return;
  environment_hardening_installed = true;

  const original_console_error = console.error.bind(console);
  console.error = function (...args) {
    try {
      if (args.some((arg) => is_resize_observer_loop_notice(arg))) return;
    } catch {
      /* Fall through to original console.error */
    }
    return original_console_error(...args);
  };

  const original_onerror = window.onerror;
  window.onerror = function (msg, source, lineno, colno, error) {
    if (msg && String(msg).includes(RESIZE_OBSERVER_LOOP_PATTERN)) {
      return true;
    }
    return original_onerror ? original_onerror.call(this, msg, source, lineno, colno, error) : false;
  };

  window.addEventListener(
    "error",
    (event) => {
      if (is_resize_observer_loop_notice(event)) {
        event.preventDefault?.();
        event.stopImmediatePropagation?.();
        return;
      }
      if (is_perchance_frame_error(event)) {
        event.preventDefault?.();
        event.stopPropagation?.();
      }
    },
    true,
  );

  window.addEventListener(
    "unhandledrejection",
    (event) => {
      if (is_resize_observer_loop_notice(event?.reason)) {
        event.preventDefault?.();
        event.stopPropagation?.();
        return;
      }
      if (is_perchance_frame_error(event?.reason)) {
        event.preventDefault?.();
        event.stopPropagation?.();
      }
    },
    true,
  );
}

/**
 * Ensures all design tokens in `TOKENS` exist as CSS custom properties on `:root`.
 */
export function ensure_theme_tokens() {
  if (typeof document === "undefined" || typeof getComputedStyle !== "function") return;
  const root = document.documentElement;
  if (!root) return;

  for (const [name, value] of Object.entries(TOKENS)) {
    if (typeof value !== "string" || value === "") continue;
    const css_variable = `--${name}`;
    if (getComputedStyle(root).getPropertyValue(css_variable).trim() === "") {
      root.style.setProperty(css_variable, value);
    }
  }
}

/**
 * Resolves a Perchance plugin function from the pjs `root` namespace first
 * (the only place `{import:...}` bindings canonically live - ES modules
 * cannot see pjs scope, and indirect eval cannot reach it either), then
 * from `window` / cross-origin-safe `window.parent` (test stubs, bridges).
 * @param {string} plugin_name
 * @returns {Function | null}
 */
export function resolve_perchance_plugin(plugin_name) {
  try {
    const holder = typeof globalThis !== "undefined" ? /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (globalThis).root) : undefined;
    const root_fn = holder ? holder[plugin_name] : undefined;
    if (typeof root_fn === "function") return root_fn;
  } catch {
    /* Ignore sandbox access */
  }

  if (typeof window === "undefined") return null;

  try {
    const local_fn = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (window))[plugin_name];
    if (typeof local_fn === "function") return local_fn;
  } catch {
    /* Ignore sandbox access */
  }

  try {
    if (window.parent && window.parent !== window) {
      const parent_fn = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (window.parent))[plugin_name];
      if (typeof parent_fn === "function") return parent_fn;
    }
  } catch {
    /* Ignore cross-origin iframe boundary */
  }

  return null;
}

// 2. CSS Token Computed Resolvers

/**
 * Walks upward from `context` resolving a CSS custom property without injecting DOM nodes.
 * @param {string} var_name
 * @param {HTMLElement | null} context
 * @returns {string}
 */
function resolve_css_var(var_name, context) {
  if (typeof window === "undefined" || typeof document === "undefined") return "";
  let cur = context || document.body || document.documentElement;
  try {
    while (cur) {
      const computed = window.getComputedStyle(cur).getPropertyValue(var_name).trim();
      if (computed !== "") return computed;
      const inline = /** @type {HTMLElement} */ (cur).style?.getPropertyValue?.(var_name)?.trim() ?? "";
      if (inline !== "") return inline;
      cur = cur.parentElement;
    }
  } catch {
    /* Fall through */
  }
  return "";
}

/**
 * @param {string} raw
 * @param {HTMLElement | null} context
 * @param {any} fallback
 * @param {((value: string, fb: any, ctx: HTMLElement | null) => any) | null} recurse_fn
 */
function resolve_var_expression(raw, context, fallback, recurse_fn) {
  if (typeof window === "undefined" || typeof document === "undefined") return undefined;

  let var_name = "";
  let var_fallback = "";

  if (raw.startsWith("--")) {
    var_name = raw;
  } else if (raw.startsWith("var(")) {
    // Balanced-paren scan: a [^)]+ capture truncates fallbacks that contain
    // their own parentheses (e.g. var(--x, calc(10px + 2px))).
    let depth = 0;
    let close_index = -1;
    for (let index = 3; index < raw.length; index++) {
      if (raw[index] === "(") depth++;
      else if (raw[index] === ")") {
        depth--;
        if (depth === 0) {
          close_index = index;
          break;
        }
      }
    }
    if (close_index === raw.length - 1) {
      const inner = raw.slice(4, close_index);
      let inner_depth = 0;
      let comma_index = -1;
      for (let index = 0; index < inner.length; index++) {
        if (inner[index] === "(") inner_depth++;
        else if (inner[index] === ")") inner_depth--;
        else if (inner[index] === "," && inner_depth === 0) {
          comma_index = index;
          break;
        }
      }
      var_name = (comma_index === -1 ? inner : inner.slice(0, comma_index)).trim();
      var_fallback = comma_index === -1 ? "" : inner.slice(comma_index + 1).trim();
    }
  }

  if (!var_name) return undefined;
  const resolved = resolve_css_var(var_name, context);
  if (resolved) return recurse_fn ? recurse_fn(resolved, fallback, context) : resolved;
  if (var_fallback) return recurse_fn ? recurse_fn(var_fallback, fallback, context) : var_fallback;
  return fallback;
}

/**
 * Shared numeric-token preamble for the CSS resolvers below: nullish or
 * NaN numbers resolve to the fallback, plain numbers pass through, and
 * everything else becomes a trimmed raw string (empty resolves to fallback).
 * @param {string | number | undefined} value
 * @param {number} fallback
 * @returns {{ done: number } | { raw: string }}
 */
function numeric_token(value, fallback) {
  if (value === undefined || value === null) return { done: fallback };
  if (typeof value === "number") return { done: Number.isNaN(value) ? fallback : value };
  const raw = String(value).trim();
  return raw ? { raw } : { done: fallback };
}

/**
 * Resolves a CSS value (`px`, `rem`, `calc()`, or CSS variable) to a pixel number.
 * @param {string | number | undefined} value
 * @param {number} [fallback=0]
 * @param {HTMLElement | null} [context=null]
 * @returns {number}
 */
export function resolve_px(value, fallback = 0, context = null) {
  const token = numeric_token(value, fallback);
  if ("done" in token) return token.done;
  const raw = token.raw;

  const px_match = raw.match(/^([-.\d]+)(?:px)?$/);
  if (px_match) {
    const num = parseFloat(px_match[1]);
    return Number.isNaN(num) ? fallback : num;
  }

  const rem_match = raw.match(/^([-.\d]+)rem$/);
  if (rem_match) {
    const rem = parseFloat(rem_match[1]);
    if (Number.isNaN(rem)) return fallback;
    if (typeof window !== "undefined" && typeof document !== "undefined") {
      const root_font = parseFloat(window.getComputedStyle(document.documentElement).fontSize);
      return rem * (Number.isNaN(root_font) || root_font <= 0 ? 16 : root_font);
    }
    return rem * 16;
  }

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const var_result = resolve_var_expression(raw, context, fallback, resolve_px);
    if (var_result !== undefined) return var_result;

    if (raw.startsWith("calc(") && raw.endsWith(")")) {
      const inner = raw.slice(5, -1).trim();
      // Additive chains fold left-to-right over top-level +/- operators
      // (paren-depth aware, so var(--my-var) dashes never split). A single
      // binary split loses every term after the second.
      const terms = [];
      let term_start = 0;
      let paren_depth = 0;
      let has_operator = false;
      for (let index = 0; index < inner.length; index++) {
        const char = inner[index];
        if (char === "(") paren_depth++;
        else if (char === ")") paren_depth--;
        else if (paren_depth === 0 && (char === "+" || char === "-") && inner.slice(term_start, index).trim() !== "") {
          terms.push({ text: inner.slice(term_start, index).trim(), operator: has_operator ? inner[term_start - 1] : "+" });
          term_start = index + 1;
          has_operator = true;
        }
      }
      terms.push({ text: inner.slice(term_start).trim(), operator: has_operator ? inner[term_start - 1] : "+" });
      if (terms.length > 1 && terms.every((term) => term.text !== "")) {
        let total = resolve_px(terms[0].text, NaN, context);
        let fold_ok = !Number.isNaN(total);
        for (let index = 1; fold_ok && index < terms.length; index++) {
          const operand = resolve_px(terms[index].text, NaN, context);
          if (Number.isNaN(operand)) fold_ok = false;
          else total = terms[index].operator === "-" ? total - operand : total + operand;
        }
        if (fold_ok) return total;
      }
      const mult_match = inner.match(/^(.+?)\s*([*/])\s*(.+)$/);
      if (mult_match) {
        const left = resolve_px(mult_match[1].trim(), NaN, context);
        const right = parseFloat(mult_match[3]);
        if (!Number.isNaN(left) && !Number.isNaN(right)) {
          return (
            mult_match[2] === "*" ? left * right
            : right !== 0 ? left / right
            : fallback
          );
        }
      }
    }
  }

  return fallback;
}

/**
 * Resolves a CSS duration (`ms`, `s`, `0`, or CSS variable) to milliseconds.
 * Rejects ambiguous unitless non-zero strings.
 * @param {string | number | undefined} value
 * @param {number} [fallback=0]
 * @param {HTMLElement | null} [context=null]
 * @returns {number}
 */
export function resolve_ms(value, fallback = 0, context = null) {
  const token = numeric_token(value, fallback);
  if ("done" in token) return token.done;
  const raw = token.raw;

  const ms_match = raw.match(/^([-.\d]+)ms$/);
  if (ms_match) {
    const num = parseFloat(ms_match[1]);
    return Number.isNaN(num) || num < 0 ? fallback : num;
  }

  const s_match = raw.match(/^([-.\d]+)s$/);
  if (s_match) {
    const num = parseFloat(s_match[1]);
    return Number.isNaN(num) || num < 0 ? fallback : num * 1000;
  }

  if (raw === "0") return 0;

  const var_result = resolve_var_expression(raw, context, fallback, resolve_ms);
  return var_result !== undefined ? var_result : fallback;
}

/**
 * Resolves a unitless CSS numeric value or CSS variable to a number.
 * @param {string | number | undefined} value
 * @param {number} [fallback=0]
 * @param {HTMLElement | null} [context=null]
 * @returns {number}
 */
export function resolve_number(value, fallback = 0, context = null) {
  const token = numeric_token(value, fallback);
  if ("done" in token) return token.done;
  const raw = token.raw;

  if (/^[-.\d]+$/.test(raw)) {
    const num = parseFloat(raw);
    return Number.isNaN(num) ? fallback : num;
  }

  const var_result = resolve_var_expression(raw, context, fallback, resolve_number);
  return var_result !== undefined ? var_result : fallback;
}

/**
 * Resolves a CSS variable to its raw string value or passes through literal strings.
 * @param {string | undefined} value
 * @param {string} [fallback=""]
 * @param {HTMLElement | null} [context=null]
 * @returns {string}
 */
export function resolve_string(value, fallback = "", context = null) {
  if (value === undefined || value === null) return fallback;
  const raw = String(value).trim();
  if (!raw) return fallback;

  const var_result = resolve_var_expression(raw, context, fallback, null);
  return var_result !== undefined ? var_result : raw || fallback;
}

// 3. View Transitions & Blob Downloads

/**
 * Triggers a browser download of a Blob or string payload.
 * @param {string} filename
 * @param {string | Blob} content
 * @param {string} [mime="application/octet-stream"]
 * @returns {boolean}
 */
export function download_blob(filename, content, mime = "application/octet-stream") {
  if (typeof document === "undefined") return false;
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

/**
 * Downloads a JSON-serializable value as an indented `.json` file.
 * @param {string} filename
 * @param {any} value
 * @returns {boolean}
 */
export const download_json_file = (filename, value) => download_blob(filename, JSON.stringify(value, null, 2), "application/json;charset=utf-8");

/**
 * Downloads markdown text as a `.md` file.
 * @param {string} filename
 * @param {string} markdown
 * @returns {boolean}
 */
export const download_markdown_file = (filename, markdown) => download_blob(filename, markdown, "text/markdown;charset=utf-8");

/**
 * Copies text to the clipboard.
 * @param {string} text
 * @returns {Promise<boolean>} True when the copy succeeded.
 */
export async function copy_text_to_clipboard(text) {
  if (typeof navigator === "undefined" || !navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(String(text ?? ""));
    return true;
  } catch {
    return false;
  }
}
