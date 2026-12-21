/**
 * @file src/media/motion.svelte.js
 * 🌌 THE UNIFIED MOTION & KINETIC ENGINE
 * Centralized Svelte 5 native physics, spring curves, card flight travel,
 * and shared enter/exit transitions.
 *
 * Consolidates engine, kinetic, transitions, and card-flight into a single
 * cohesive media module.
 */

import { clamp, resolve_ms, resolve_number, resolve_string } from "@utils";
import { quartOut } from "svelte/easing";
import { Spring } from "svelte/motion";

// [SECTION 1: GLOBAL MOTION STATE & ACCESSIBILITY]

const media_query = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

let is_reduced_state = $state(!!media_query?.matches);

if (media_query) {
  media_query.addEventListener("change", (e) => {
    is_reduced_state = e.matches;
  });
}

/**
 * Global motion state engine tracking visual intensity and accessibility states.
 * @namespace
 * @property {number} intensity - Global animation speed/play multiplier (0.0 to 1.0).
 * @property {boolean} is_reduced - Evaluates to true if hardware or user requests reduced motion.
 */
export const motion = $state({
  intensity: 1.0,
  get is_reduced() {
    return is_reduced_state;
  },
  set is_reduced(value) {
    is_reduced_state = value;
  },
});

// [SECTION 2: KINETIC HOVER & SPRING PRIMITIVES]

/**
 * Helper to find appropriate animation target
 * @param {Element} node
 * @returns {HTMLElement}
 */
const get_target = (node) => /** @type {HTMLElement} */ (node.querySelector("svg") || node);

/**
 * Standardized manager for registering hover-triggered physical animations.
 * Synchronizes with global motion engine intensity and prefers-reduced-motion.
 *
 * @param {HTMLElement} node - Element target.
 * @param {object} config - Configuration options.
 * @param {(target: HTMLElement, intensity: number) => Animation | null} config.animate - Trigger animation builder.
 * @param {(target: HTMLElement, currentAnimation: Animation | null) => void} [config.onStop] - Stop animation hook.
 * @returns {import('svelte/action').ActionReturn}
 */
function create_kinetic_action(node, config) {
  /** @type {Animation | null} */
  let animation = null;
  let is_hovered = false;

  const trigger = () => {
    is_hovered = true;
    node.dataset.kinetic = "true";

    const intensity = motion.is_reduced ? 0 : motion.intensity;
    if (intensity === 0) return;

    const target = get_target(node);
    if (animation) {
      animation.cancel();
      animation = null;
    }
    animation = config.animate(target, intensity);
  };

  const stop = () => {
    is_hovered = false;
    const target = get_target(node);
    if (config.onStop) {
      config.onStop(target, animation);
    } else if (animation) {
      animation.cancel();
    }
    animation = null;
  };

  let cleanup_effect = null;
  if (typeof window !== "undefined") {
    cleanup_effect = $effect.root(() => {
      $effect(() => {
        const intensity = motion.is_reduced ? 0 : motion.intensity;
        if (!is_hovered) return;
        if (intensity === 0) {
          animation?.cancel();
          animation = null;
          return;
        }
        if (animation) {
          animation.playbackRate = intensity;
          return;
        }
        animation = config.animate(get_target(node), intensity);
      });
    });
  }

  node.addEventListener("mouseenter", trigger);
  node.addEventListener("mouseleave", stop);

  return {
    destroy() {
      if (animation) animation.cancel();
      if (cleanup_effect) cleanup_effect();
      node.removeEventListener("mouseenter", trigger);
      node.removeEventListener("mouseleave", stop);
    },
  };
}

/**
 * Shimmy Action - nervous high-frequency jitter (rotation + translation).
 * @param {HTMLElement} node
 * @returns {import('svelte/action').ActionReturn}
 */
export function shimmy(node) {
  return create_kinetic_action(node, {
    animate: (target, intensity) => {
      const base_duration = resolve_ms("--transition-duration-slow", 500, node);
      const animation = target.animate(
        [
          { transform: "translate(0, 0) rotate(0deg)" },
          { transform: "translate(calc(var(--spacing-kinetic-shimmy-offset) * -1), var(--spacing-kinetic-shimmy-y)) rotate(-30deg)" },
          { transform: "translate(var(--spacing-kinetic-shimmy-offset), calc(var(--spacing-kinetic-shimmy-y) * -1)) rotate(30deg)" },
          { transform: "translate(0, 0) rotate(0deg)" },
        ],
        { duration: base_duration, easing: "linear", iterations: Infinity },
      );
      animation.playbackRate = intensity;
      return animation;
    },
  });
}
shimmy.is_kinetic = true;

/**
 * Pulse Action - looping heartbeat thump.
 * @param {HTMLElement} node
 * @returns {import('svelte/action').ActionReturn}
 */
export function pulse(node) {
  /** @type {Animation | null} */
  let return_anim = null;

  return create_kinetic_action(node, {
    animate: (target, intensity) => {
      if (return_anim) {
        return_anim.cancel();
        return_anim = null;
      }
      const base_duration = resolve_ms("--transition-duration-ambient", 2000, node);
      const animation = target.animate(
        [
          { transform: "scale(1)", offset: 0 },
          { transform: "var(--scale-pulse)", offset: 0.14 },
          { transform: "scale(1)", offset: 0.28 },
          { transform: "var(--scale-pulse)", offset: 0.42 },
          { transform: "scale(1)", offset: 0.7 },
          { transform: "scale(1)", offset: 1 },
        ],
        { duration: base_duration, easing: "ease-in-out", iterations: Infinity },
      );
      animation.playbackRate = intensity;
      return animation;
    },
    onStop: (target, currentAnimation) => {
      if (currentAnimation) {
        currentAnimation.cancel();
        const duration = resolve_ms("--transition-duration-fast", 150, node);
        const easing = resolve_string("--ease-out", "cubic-bezier(0.23, 1, 0.32, 1)", node);
        return_anim = target.animate([{ transform: "scale(1)" }], { duration, easing });
        return_anim.onfinish = () => {
          return_anim = null;
        };
      }
    },
  });
}
pulse.is_kinetic = true;

/**
 * Roll Action - full 360 degree rotation powered by spring physics.
 * @param {HTMLElement} node
 * @param {number} [direction=1]
 * @returns {import('svelte/action').ActionReturn}
 */
export function roll(node, direction = 1) {
  const stiffness = resolve_number("--spring-stiffness-standard", 0.15, node);
  const damping = resolve_number("--spring-damping-standard", 0.8, node);
  const angle_spring = new Spring(0, { stiffness, damping });

  const target = get_target(node);

  const trigger = () => {
    const intensity = motion.is_reduced ? 0 : motion.intensity;
    if (intensity === 0) return;
    node.dataset.kinetic = "true";
    angle_spring.target = 360 * direction;
  };

  const stop = () => {
    angle_spring.target = 0;
  };

  /** @type {(() => void) | null} */
  let cleanup_effect = null;
  if (typeof window !== "undefined") {
    cleanup_effect = $effect.root(() => {
      $effect(() => {
        const intensity = motion.is_reduced ? 0 : motion.intensity;
        if (intensity === 0) {
          angle_spring.set(0, { instant: true });
          target.style.transform = "rotate(0deg)";
          return;
        }
        const val = angle_spring.current;
        target.style.transform = `rotate(${val}deg)`;
      });
    });
  }

  node.addEventListener("mouseenter", trigger);
  node.addEventListener("mouseleave", stop);

  return {
    destroy() {
      if (cleanup_effect) cleanup_effect();
      node.removeEventListener("mouseenter", trigger);
      node.removeEventListener("mouseleave", stop);
    },
  };
}
roll.is_kinetic = true;

/**
 * Stab Action - quick horizontal thrust.
 * @param {HTMLElement} node
 * @returns {import('svelte/action').ActionReturn}
 */
export function stab(node) {
  return create_kinetic_action(node, {
    animate: (target, intensity) => {
      const base_duration = resolve_ms("--transition-duration-slow", 500, node);
      const easing = resolve_string("--ease-out", "cubic-bezier(0.23, 1, 0.32, 1)", node);
      const animation = target.animate(
        [
          { transform: "translateX(0)", offset: 0 },
          { transform: "translateX(var(--spacing-kinetic-stab-distance))", offset: 0.2 },
          { transform: "translateX(0)", offset: 1 },
        ],
        { duration: base_duration, easing, iterations: Infinity },
      );
      animation.playbackRate = intensity;
      return animation;
    },
  });
}
stab.is_kinetic = true;

// [SECTION 3: SHARED ENTER/EXIT TRANSITIONS]

const RISE_DISTANCE = 10;
const SETTLE_SCALE = 0.97;

/**
 * Standard overlay entrance: fade + rise 10px + settle from 97% scale.
 * @param {HTMLElement} _node
 * @param {{ duration?: number }} [opts]
 * @returns {import('svelte/transition').TransitionConfig}
 */
export function overlay_in(_node, { duration = 300 } = {}) {
  const d = motion.is_reduced ? 0 : duration;
  return {
    duration: d,
    easing: quartOut,
    css: (t) => `opacity: ${t}; transform: translateY(${(1 - t) * RISE_DISTANCE}px) scale(${SETTLE_SCALE + (1 - SETTLE_SCALE) * t});`,
  };
}

/**
 * Standard overlay exit: quick fade + settle down to 97% scale.
 * @param {HTMLElement} _node
 * @param {{ duration?: number }} [opts]
 * @returns {import('svelte/transition').TransitionConfig}
 */
export function overlay_out(_node, { duration = 160 } = {}) {
  const d = motion.is_reduced ? 0 : duration;
  return { duration: d, easing: quartOut, css: (t) => `opacity: ${t}; transform: scale(${SETTLE_SCALE + (1 - SETTLE_SCALE) * t});` };
}

/**
 * Feed / library item entrance: gentle rise, no scale (keeps text crisp).
 * @param {HTMLElement} _node
 * @param {{ duration?: number }} [opts]
 * @returns {import('svelte/transition').TransitionConfig}
 */
export function item_in(_node, { duration = 300 } = {}) {
  const d = motion.is_reduced ? 0 : duration;
  return { duration: d, easing: quartOut, css: (t) => `opacity: ${t}; transform: translateY(${(1 - t) * RISE_DISTANCE}px);` };
}

// [SECTION 4: CLONE-BASED PHYSICAL CARD FLIGHT ENGINE]

const GLIDE_EASE = "cubic-bezier(0.25, 1, 0.5, 1)";
const PICKUP_EASE = "cubic-bezier(0.3, 0.9, 0.4, 1)";
const EXIT_EASE = "cubic-bezier(0.4, 0, 1, 1)";

/** @typedef {{ left: number, top: number, width: number, height: number }} Rect */

const CARD_TYPES = ["ai", "fractal", "user"];
let _begin_flight_running = false;
let scrub_style_injected = false;

/**
 * Clones a card element into a fixed-position stand-in ready to be flown.
 * @param {HTMLElement} el
 * @param {string} tag
 * @param {number} z
 * @returns {HTMLElement}
 */
function make_card_clone(el, tag, z) {
  const clone = /** @type {HTMLElement} */ (el.cloneNode(true));
  clone.classList.remove("scale-96", "scale-sink");
  clone.setAttribute(tag, "true");
  clone.setAttribute("aria-hidden", "true");
  clone.style.position = "fixed";
  clone.style.margin = "0";
  clone.style.zIndex = String(z);
  clone.style.pointerEvents = "none";
  clone.style.willChange = "transform, opacity";
  clone.style.transformOrigin = "top left";
  clone.style.transition = "none";
  clone.style.opacity = "";
  clone.style.filter =
    "brightness(1.12) drop-shadow(0 calc(var(--spacing-unit, 4px) * 3) calc(var(--spacing-unit, 4px) * 5) oklch(from var(--color-chalk) l c h / 0.55))";
  clone.removeAttribute("data-scrub-hidden");
  clone.removeAttribute("data-scrub-prev-tabindex");
  clone.style.cursor = "default";
  clone.querySelectorAll(".pointer-events-auto").forEach((n) => n.style.setProperty("pointer-events", "none", "important"));
  strip_card_text(clone);
  document.body.appendChild(clone);
  return clone;
}

/** @param {HTMLElement} el */
function rect_of(el) {
  return el.getBoundingClientRect();
}

/**
 * Hides a card's text and badge layers (art-only flight).
 * @param {HTMLElement} el
 */
function strip_card_text(el) {
  el.querySelectorAll("[data-card-text], [data-card-badge]").forEach((node) => {
    node.style.opacity = "0";
  });
}

function place(clone, rect) {
  clone.style.left = `${rect.left}px`;
  clone.style.top = `${rect.top}px`;
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
}

function ease_out_cubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Computes translation deltas and scale ratios between two bounding rects.
 * @param {Rect} from_rect
 * @param {Rect} to_rect
 */
function compute_flight_delta(from_rect, to_rect) {
  return {
    dx: to_rect.left - from_rect.left,
    dy: to_rect.top - from_rect.top,
    sx: to_rect.width / Math.max(1, from_rect.width),
    sy: to_rect.height / Math.max(1, from_rect.height),
  };
}

/**
 * Fades a flight clone out and removes it from the DOM after `duration_ms`.
 * @param {HTMLElement} clone
 * @param {number} duration_ms
 * @param {string} [transform]
 */
function dissolve_clone(clone, duration_ms, transform) {
  clone.style.transition =
    transform ? `transform ${duration_ms}ms var(--ease-out), opacity ${duration_ms}ms var(--ease-out)` : `opacity ${duration_ms}ms var(--ease-out)`;
  if (transform) clone.style.transform = transform;
  clone.style.opacity = "0";
  setTimeout(() => clone.remove(), duration_ms + 40);
}

// FLIGHT TRANSITIONS

/**
 * Carries a clone of `source_el` from `from_rect` to `to_rect` (pickup lift →
 * glide → set-down dissolve). Resolves once the card has landed and `on_land`
 * has run.
 * @param {HTMLElement} source_el
 * @param {Rect} from_rect
 * @param {Rect} to_rect
 * @param {object} [options]
 * @param {(clone: HTMLElement) => void} [options.on_clone] - Re-dress the flying clone right after it spawns (e.g. swap in new portrait/name)
 * @param {() => void} [options.on_land] - Commit real state here (runs under the clone, before it dissolves)
 * @param {number} [options.pickup_ms]
 * @param {number} [options.glide_ms]
 * @param {string} [options.tag]
 * @param {number | string} [options.z]
 * @returns {Promise<void>}
 */
export function fly_card_in(source_el, from_rect, to_rect, options = {}) {
  if (typeof document === "undefined" || motion.is_reduced) {
    options.on_land?.();
    return Promise.resolve();
  }
  const { on_clone, on_land, pickup_ms = 90, glide_ms = 380, tag = "data-flight-clone", z = "var(--z-index-overlay)" } = options;
  return new Promise((resolve) => {
    const clone = make_card_clone(source_el, tag, z);
    place(clone, from_rect);
    on_clone?.(clone);

    const { dx, dy, sx, sy } = compute_flight_delta(from_rect, to_rect);

    // Pickup: quick pull up and slight tilt out of wherever the card was.
    requestAnimationFrame(() => {
      clone.style.transition = `transform ${pickup_ms}ms ${PICKUP_EASE}`;
      clone.style.transform = "translateY(-14px) rotate(-3deg) scale(1.05)";
    });

    let landed = false;
    const land = async () => {
      if (landed) return;
      landed = true;
      try {
        await on_land?.();
      } finally {
        const finish = () => {
          clone.remove();
          resolve();
        };
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(finish);
        } else {
          finish();
        }
      }
    };

    // Glide: carry the card across the stage.
    setTimeout(() => {
      clone.style.transition = `transform ${glide_ms}ms ${GLIDE_EASE}, filter ${glide_ms}ms ${GLIDE_EASE}`;
      clone.style.transform = `translate(${dx}px, ${dy}px) rotate(0deg) scale(${sx}, ${sy})`;
      clone.style.filter = "none";
      clone.addEventListener("transitionend", (e) => {
        if (e.target === clone && e.propertyName === "transform") land();
      });
    }, pickup_ms + 10);
    // Safety net: if the flight transition event is ever lost, land anyway.
    setTimeout(land, pickup_ms + glide_ms + 10);
  });
}

/**
 * Carries a clone of `source_el` out of its current position to `to_rect` and
 * dissolves it mid-air (used to return a swapped-out card to the deck).
 * @param {HTMLElement} source_el
 * @param {Rect} to_rect
 * @param {object} [options]
 * @param {number} [options.duration_ms]
 * @param {number} [options.tilt_deg]
 * @param {string} [options.tag]
 * @param {number | string} [options.z]
 * @returns {void}
 */
export function fly_card_out(source_el, to_rect, options = {}) {
  if (typeof document === "undefined" || motion.is_reduced) return;
  const { duration_ms = 300, tilt_deg = -8, tag = "data-flight-out", z = "var(--z-index-max)" } = options;
  const from = rect_of(source_el);
  const clone = make_card_clone(source_el, tag, z);
  place(clone, from);

  const { dx, dy, sx, sy } = compute_flight_delta(from, to_rect);

  const fade_delay = Math.round(duration_ms * 0.5);
  const fade_ms = Math.round(duration_ms * 0.4);
  requestAnimationFrame(() => {
    clone.style.transition = `transform ${duration_ms}ms ${EXIT_EASE}, opacity ${fade_ms}ms var(--ease-out) ${fade_delay}ms`;
    clone.style.transform = `translate(${dx}px, ${dy}px) rotate(${tilt_deg}deg) scale(${sx}, ${sy})`;
    clone.style.opacity = "0";
  });
  setTimeout(() => clone.remove(), duration_ms + fade_delay + fade_ms + 60);
}

/**
 * Cover-style card flight: carries a clone from one rect to another by lerping
 * its left/top/width/height directly (rAF-driven). Because the card's art is
 * object-cover, the box grows/shrinks and the image crops - it never stretches
 * like a non-uniform transform scale would.
 * @param {HTMLElement} source_el
 * @param {Rect} from_rect
 * @param {Rect} to_rect
 * @param {object} [options]
 * @param {number} [options.duration]
 * @param {number} [options.delay]
 * @param {string} [options.tag]
 * @param {number | string} [options.z]
 * @param {(clone: HTMLElement) => void} [options.on_clone]
 * @param {() => void} [options.on_land]
 * @returns {Promise<void>}
 */
function cover_flight(source_el, from_rect, to_rect, options = {}) {
  const { duration = 380, delay = 0, tag = "data-begin-flight", z = "var(--z-index-max)", on_clone, on_land } = options;
  return new Promise((resolve) => {
    const clone = make_card_clone(source_el, tag, z);
    clone.style.willChange = "left, top, width, height";
    place(clone, from_rect);
    on_clone?.(clone);

    const start = Date.now() + delay;
    const step = () => {
      const t = clamp((Date.now() - start) / duration, 0, 1);
      const e = ease_out_cubic(t);
      clone.style.left = `${from_rect.left + (to_rect.left - from_rect.left) * e}px`;
      clone.style.top = `${from_rect.top + (to_rect.top - from_rect.top) * e}px`;
      clone.style.width = `${from_rect.width + (to_rect.width - from_rect.width) * e}px`;
      clone.style.height = `${from_rect.height + (to_rect.height - from_rect.height) * e}px`;
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        // Land: reveal the real card beneath, then dissolve the clone.
        try {
          on_land?.();
        } finally {
          dissolve_clone(clone, 140);
          resolve();
        }
      }
    };
    if (delay > 0) setTimeout(() => requestAnimationFrame(step), delay);
    else requestAnimationFrame(step);
  });
}

function msg_card(type) {
  return document.querySelector(`[data-msg-prologue] [data-msg-card="${type}"] [data-card-root]`);
}
function panel_card(type) {
  return document.querySelector(`[data-panel-card="${type}"] [data-card-root]`);
}

function ensure_scrub_style() {
  if (scrub_style_injected || typeof document === "undefined") return;
  scrub_style_injected = true;
  const style = document.createElement("style");
  style.id = "card-flight-scrub-style";
  style.textContent =
    "[data-scrub-hidden]{opacity:0!important;transition:none!important}" + "[data-scrub-hidden], [data-scrub-hidden] *{pointer-events:none!important}";
  document.head.appendChild(style);
}

/** Instantly hides an element while keeping its layout box. */
function hide_card(el) {
  if (!el) return;
  ensure_scrub_style();
  el.setAttribute("data-scrub-hidden", "true");
  if (el.hasAttribute("tabindex")) {
    el.setAttribute("data-scrub-prev-tabindex", el.getAttribute("tabindex") || "0");
    el.setAttribute("tabindex", "-1");
  }
}

/** Reveals an element, letting its own transition fade it back in. */
function show_card(el) {
  if (!el) return;
  if (!el.hasAttribute("data-scrub-hidden")) return;
  const prev = el.getAttribute("data-scrub-prev-tabindex");
  if (prev !== null) el.setAttribute("tabindex", prev);
  el.removeAttribute("data-scrub-prev-tabindex");
  el.removeAttribute("data-scrub-hidden");
}

function hide_panels() {
  for (const type of CARD_TYPES) hide_card(panel_card(type));
}
function show_msg_cards() {
  for (const type of CARD_TYPES) show_card(msg_card(type));
}

function msg_badge() {
  return document.querySelector("[data-msg-prologue] [data-msg-style-badge]");
}
function panel_badge() {
  return document.querySelector("[data-panel-style-badge]");
}
function msg_title() {
  const row = document.querySelector("[data-msg-prologue]");
  return row?.parentElement?.querySelector("[data-msg-title]") ?? null;
}

function show_msg_badge() {
  show_card(msg_badge());
}
function hide_panel_badge() {
  hide_card(panel_badge());
}

function reset_title(title) {
  if (title) title.style.transform = "";
}

/**
 * Flies a title element from `from_rect` to `to_rect` using transform translation + uniform scale
 * (avoids mid-flight line-wrap jitter), revealing the real destination title on land.
 * @param {HTMLElement} source_el
 * @param {Rect} from_rect
 * @param {Rect} to_rect
 * @param {{ duration?: number, delay?: number, on_land?: () => void }} [options]
 */
function fly_title_element(source_el, from_rect, to_rect, options = {}) {
  const { duration = 420, delay = 0, on_land } = options;
  return new Promise((resolve) => {
    const clone = /** @type {HTMLElement} */ (source_el.cloneNode(true));
    clone.setAttribute("data-begin-flight", "true");
    clone.setAttribute("aria-hidden", "true");
    clone.style.position = "fixed";
    clone.style.margin = "0";
    clone.style.zIndex = "var(--z-index-max)";
    clone.style.pointerEvents = "none";
    clone.style.willChange = "transform, opacity";
    clone.style.transformOrigin = "top left";
    clone.style.transition = "none";
    place(clone, from_rect);
    document.body.appendChild(clone);

    const dx = to_rect.left - from_rect.left;
    const dy = to_rect.top - from_rect.top;
    const scale = Math.min(to_rect.width / Math.max(1, from_rect.width), to_rect.height / Math.max(1, from_rect.height));

    let landed = false;
    const land = () => {
      if (landed) return;
      landed = true;
      try {
        on_land?.();
      } finally {
        dissolve_clone(clone, 140);
        resolve();
      }
    };

    const launch = () => {
      requestAnimationFrame(() => {
        clone.style.transition = `transform ${duration}ms ${GLIDE_EASE}`;
        clone.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
        clone.addEventListener("transitionend", (e) => {
          if (e.target === clone && e.propertyName === "transform") land();
        });
      });
      setTimeout(land, duration + 40);
    };

    if (delay > 0) setTimeout(launch, delay);
    else launch();
  });
}

export function clear_card_location() {
  if (typeof document === "undefined") return;
  document.querySelectorAll("[data-card-root], [data-msg-style-badge], [data-panel-style-badge], [data-msg-title]").forEach(show_card);
  reset_title(msg_title());
}

export function update_card_scrub() {
  if (typeof document === "undefined" || _begin_flight_running) return;
  show_msg_cards();
  hide_panels();
  show_msg_badge();
  hide_panel_badge();
  show_card(msg_title());
  reset_title(msg_title());
}

export function capture_storyboard_flight(enabled = { ai: true, fractal: true, user: true }) {
  if (typeof document === "undefined") return null;
  const assets = { clones: {}, rects: {} };

  for (const type of CARD_TYPES) {
    if (!enabled[type]) continue;
    const root = document.querySelector(`[data-slot-type="${type}"] [data-card-root]`);
    if (!root) continue;
    const retained = /** @type {HTMLElement} */ (root.cloneNode(true));
    retained.style.removeProperty("view-transition-name");
    assets.clones[type] = retained;
    assets.rects[type] = rect_of(/** @type {HTMLElement} */ (root));
  }

  if (enabled.fractal) {
    const badge_root = document.querySelector(`[data-slot-type="fractal"] [data-card-badge]`);
    if (badge_root) {
      const retained = /** @type {HTMLElement} */ (badge_root.cloneNode(true));
      retained.style.removeProperty("view-transition-name");
      assets.badge = { clone: retained, rect: rect_of(/** @type {HTMLElement} */ (badge_root)) };
    }
  }

  const title_el = document.querySelector("[data-storyboard-title]");
  if (title_el) {
    const retained = /** @type {HTMLElement} */ (title_el.cloneNode(true));
    retained.style.removeProperty("view-transition-name");
    assets.title = { clone: retained, rect: rect_of(/** @type {HTMLElement} */ (title_el)) };
  }

  return assets.clones.ai || assets.clones.fractal || assets.clones.user || assets.title ? assets : null;
}

export async function fly_storyboard_cards_into_prologue(assets, dst_rects = {}) {
  if (typeof document === "undefined" || motion.is_reduced || !assets || _begin_flight_running) return;
  _begin_flight_running = true;

  const jobs = [];

  CARD_TYPES.forEach((type, i) => {
    const clone_src = assets.clones[type];
    const from_rect = assets.rects[type];
    const dst = /** @type {HTMLElement | null} */ (msg_card(type));
    if (!clone_src || !from_rect || !dst) {
      show_card(dst);
      return;
    }
    hide_card(dst);
    jobs.push(
      cover_flight(clone_src, from_rect, dst_rects[type] || rect_of(dst), {
        tag: "data-begin-flight",
        z: "var(--z-index-max)",
        duration: 420,
        delay: i * 110,
        on_clone: (clone) => clone.style.removeProperty("view-transition-name"),
        on_land: () => show_card(dst),
      }),
    );
  });

  const badge_src = assets.badge?.clone;
  const badge_from = assets.badge?.rect;
  const badge_dst = document.querySelector("[data-msg-prologue] [data-msg-style-badge]");
  if (badge_src && badge_from && badge_dst) {
    hide_card(badge_dst);
    jobs.push(
      cover_flight(badge_src, badge_from, badge_dst.getBoundingClientRect(), {
        tag: "data-begin-flight",
        z: "var(--z-index-max)",
        duration: 420,
        delay: 110,
        on_clone: (clone) => clone.style.removeProperty("view-transition-name"),
        on_land: () => show_card(badge_dst),
      }),
    );
  }

  const title_src = assets.title?.clone;
  const title_from = assets.title?.rect;
  const title_dst = /** @type {HTMLElement | null} */ (msg_title());
  if (title_src && title_from && title_dst) {
    hide_card(title_dst);
    jobs.push(
      fly_title_element(title_src, title_from, dst_rects.title || rect_of(title_dst), { duration: 420, delay: 0, on_land: () => show_card(title_dst) }),
    );
  }

  await Promise.all(jobs);
  _begin_flight_running = false;
}

const _transition_state = { active: false };

/**
 * Wraps `document.startViewTransition()` with a single-flight concurrency lock
 * and synchronous fallback when transitions are active or unsupported.
 * @param {() => void | Promise<void>} callback
 * @param {{ className?: string }} [options={}]
 * @returns {Promise<any>}
 */
export function guarded_transition(callback, options = {}) {
  if (typeof document === "undefined" || !document.startViewTransition || _transition_state.active) {
    callback();
    return Promise.resolve();
  }

  _transition_state.active = true;
  if (options.className) {
    document.documentElement.classList.add(options.className);
  }

  const transition = document.startViewTransition(async () => {
    try {
      await callback();
    } catch (err) {
      console.error("[TransitionGuard] Callback error during view transition:", err);
    }
  });

  const done_promise = transition.finished.finally(() => {
    if (options.className) {
      document.documentElement.classList.remove(options.className);
    }
    _transition_state.active = false;
  });

  transition.finished.catch(() => {});
  transition.ready.catch(() => {});
  transition.updateCallbackDone.catch(() => {});

  return done_promise;
}
