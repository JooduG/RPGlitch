/**
 * @file src/utils/actions.js
 * Reusable Svelte DOM actions: sanitized fragment injection, auto-resizing inputs,
 * and capture-phase outside-dismiss listeners.
 */

import { resolve_px } from "./dom.js";
import { sanitize_to_fragment } from "./html.js";
import { resolve_display_macro_segments } from "./macros.js";
import { get_signature_color } from "./palette.js";

/**
 * Injects DOMPurify-sanitized HTML fragments into `node` without `innerHTML`.
 * @param {HTMLElement} node
 * @param {string | null | undefined} content
 */
export function safe_html(node, content) {
  /** @param {string | null | undefined} new_content */
  const update_content = (new_content) => {
    node.textContent = "";
    node.appendChild(sanitize_to_fragment(new_content ?? ""));
  };
  update_content(content);
  return { update: update_content };
}

function patch_input_value_setter(node, update) {
  if (!(node instanceof HTMLTextAreaElement || node instanceof HTMLInputElement)) return null;
  const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), "value");
  if (!desc?.set) return null;
  const original_value_set = desc.set;
  try {
    Object.defineProperty(node, "value", {
      get() {
        return desc.get ? desc.get.call(this) : node.getAttribute("value");
      },
      set(v) {
        original_value_set.call(this, v);
        update();
      },
      configurable: true,
    });
    // Undo deletes the own property so the prototype setter applies again.
    // Without this, destroy() leaves a live closure scheduling resizes on a
    // detached node for the rest of its lifetime.
    return () => {
      try {
        delete node.value;
      } catch {
        /* Property is non-configurable after all */
      }
    };
  } catch {
    /* Property is non-configurable */
    return null;
  }
}

/**
 * Auto-resizes an input, textarea, or editable element to its content height,
 * batching DOM reads and writes to avoid layout thrashing.
 * @param {HTMLElement} node
 * @param {{ sync_id?: string }} [options={}]
 */
export function auto_resize(node, options = {}) {
  /** @type {number | undefined} */
  let frame;
  let last_width = 0;
  /** @type {string | null} */
  let last_val = null;

  const update = () => {
    if (frame) cancelAnimationFrame(frame);

    frame = requestAnimationFrame(() => {
      const current_val = node instanceof HTMLTextAreaElement || node instanceof HTMLInputElement ? node.value : node.textContent;
      const current_width = node.clientWidth;
      if (current_width === last_width && current_val === last_val) return;

      const buffer = resolve_px("--spacing-pixel", 2, node);
      const sync_id = options?.sync_id;
      const scope = sync_id ? node.closest(".storymode-grid, .modal-content, body") || document.body : null;
      const siblings = sync_id && scope ? scope.querySelectorAll(`[data-sync-id="${sync_id}"]`) : [node];

      siblings.forEach((s) => {
        if (s instanceof HTMLElement) s.style.height = "auto";
      });

      let max_scroll_height = 0;
      const metrics = [];
      siblings.forEach((s) => {
        if (!(s instanceof HTMLElement)) return;
        const style = getComputedStyle(s);
        const border_offset = style.boxSizing === "border-box" ? parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth) : 0;
        max_scroll_height = Math.max(max_scroll_height, s.scrollHeight);
        metrics.push({ el: s, border_offset });
      });

      metrics.forEach((m) => {
        m.el.style.height = max_scroll_height + m.border_offset + buffer + "px";
      });

      last_width = current_width;
      last_val = current_val;
    });
  };

  const restore_value_setter = patch_input_value_setter(node, update);
  node.addEventListener("input", update);
  node.addEventListener("change", update);
  const observer = new ResizeObserver(update);
  observer.observe(node);

  const mutation_observer = new MutationObserver(update);
  if (!(node instanceof HTMLTextAreaElement || node instanceof HTMLInputElement)) {
    mutation_observer.observe(node, { childList: true, characterData: true, subtree: true });
  }

  update();

  return {
    update(new_options) {
      options = new_options || {};
      update();
    },
    destroy() {
      if (frame) cancelAnimationFrame(frame);
      restore_value_setter?.();
      node.removeEventListener("input", update);
      node.removeEventListener("change", update);
      observer.disconnect();
      mutation_observer.disconnect();
    },
  };
}

/**
 * Listens for outside dismiss gestures across capture-phase pointerdown,
 * contextmenu, scroll, blur, and Escape keydown, invoking on_dismiss when outside.
 *
 * @param {(event: Event) => boolean} should_ignore
 * @param {() => void} on_dismiss
 * @returns {() => void} Cleanup teardown function
 */
export function on_dismiss_outside(should_ignore, on_dismiss) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handle_pointer = (event) => {
    if (typeof should_ignore === "function" && should_ignore(event)) {
      return;
    }
    if (event.type === "pointerdown" && event.button === 2) {
      return;
    }
    if (event.type === "pointerdown") {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    on_dismiss();
  };

  const handle_key = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      on_dismiss();
    }
  };

  const handle_blur = () => {
    on_dismiss();
  };

  window.addEventListener("pointerdown", handle_pointer, true);
  window.addEventListener("contextmenu", handle_pointer, true);
  window.addEventListener("scroll", handle_pointer, true);
  window.addEventListener("keydown", handle_key, true);
  window.addEventListener("blur", handle_blur, false);

  return () => {
    window.removeEventListener("pointerdown", handle_pointer, true);
    window.removeEventListener("contextmenu", handle_pointer, true);
    window.removeEventListener("scroll", handle_pointer, true);
    window.removeEventListener("keydown", handle_key, true);
    window.removeEventListener("blur", handle_blur, false);
  };
}

const MENTION_SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA", "INPUT", "SELECT", "BUTTON", "A"]);

/**
 * Colors resolved `@HANDLE` mentions in rendered prose with their entity
 * signature color (chat counterpart of MacroText, which only runs in
 * Profile/BracketList/DevBubble surfaces). Unresolved tokens and role
 * fallbacks keep their verbatim source text; code/interactive subtrees are
 * never touched. Idempotent: already-colored spans are skipped.
 *
 * @param {Element} root Container whose text-node descendants are scanned.
 * @param {any} [owner=null] Perspective entity for @ME/@YOU role resolution.
 * @param {Record<string, any>} [entities={}] `{ AI, USER, FRACTAL, ALL }` roster (e.g. session.display_entities).
 * @returns {number} Count of mention spans colored.
 */
export function colorize_entity_mentions(root, owner = null, entities = {}) {
  if (!root || root.nodeType !== 1) return 0;

  const text_nodes = [];
  const collect = (/** @type {Node} */ node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        if (child.textContent?.includes("@")) text_nodes.push(child);
      } else if (child.nodeType === 1) {
        const element = /** @type {Element} */ (child);
        if (MENTION_SKIP_TAGS.has(element.tagName) || element.hasAttribute("data-entity-mention") || element.dataset?.entityMention !== undefined) continue;
        collect(element);
      }
    }
  };
  collect(root);

  let colored = 0;
  for (const text_node of text_nodes) {
    const segments = resolve_display_macro_segments(text_node.textContent || "", owner, entities);
    if (!segments.some((segment) => segment.macro && segment.entity)) continue;

    const fragment = document.createDocumentFragment();
    for (const segment of segments) {
      if (segment.macro && segment.entity) {
        const span = document.createElement("span");
        span.dataset.entityMention = "";
        span.className = "entity-mention font-bold";
        span.style.color = get_signature_color(segment.entity, "var(--color-frozen)");
        span.textContent = segment.text;
        fragment.appendChild(span);
        colored++;
      } else if (segment.macro) {
        // Unresolved/role tokens keep their verbatim `@TOKEN` source text.
        fragment.appendChild(document.createTextNode(`@${segment.macro}`));
      } else {
        fragment.appendChild(document.createTextNode(segment.text));
      }
    }
    text_node.parentNode?.replaceChild(fragment, text_node);
  }
  return colored;
}
