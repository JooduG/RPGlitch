/**
 * @file src/utils/palette.js
 * Pure deterministic entity signature color and label resolution over generated design tokens.
 */

import { fnv1a_hash } from "./math.js";
import { PALETTE, SIGNATURE_COLORS } from "./tokens.js";

/**
 * Builds a deterministic hash seed string from an entity's identity metadata.
 * @param {any} entity
 * @returns {string}
 */
function build_entity_seed(entity) {
  if (typeof entity !== "object" || !entity) return String(entity || "default");
  const tags = Array.isArray(entity.tags) ? entity.tags : [];
  const joined = [entity.name || "", ...tags].filter(Boolean).join(",");
  return joined || entity.id || "default";
}

/**
 * Returns the deterministic fallback signature token for an entity.
 * @param {any} entity
 * @returns {string}
 */
function hash_signature_token(entity) {
  return SIGNATURE_COLORS[fnv1a_hash(build_entity_seed(entity)) % SIGNATURE_COLORS.length];
}

/**
 * Returns the human-readable pigment label for an entity's signature color.
 * Exact lowercase token match only (e.g. `"teal"` -> `"Scientific Teal"`).
 * @param {{ signature_color?: string, name?: string, tags?: string[], id?: string } | string | null | undefined} entity
 * @returns {string}
 */
export function get_signature_label(entity) {
  if (!entity) return PALETTE.frozen.label;
  const color = typeof entity === "object" ? entity.signature_color : String(entity);
  if (typeof color === "string" && Object.hasOwn(PALETTE, color)) {
    return PALETTE[color].label;
  }
  return PALETTE[hash_signature_token(entity)].label;
}

/**
 * Resolves the CSS color variable or literal color string for an entity.
 * Exact lowercase token match only (e.g. `"teal"` -> `"var(--color-teal)"`).
 * @param {{ signature_color?: string, name?: string, tags?: string[], id?: string } | string | null | undefined} entity
 * @param {string} [fallback="var(--color-frozen)"]
 * @returns {string}
 */
export function get_signature_color(entity, fallback = "var(--color-frozen)") {
  if (!entity) return fallback;

  const color =
    typeof entity === "string" ? entity
    : typeof entity === "object" && entity.signature_color ? entity.signature_color
    : null;

  if (typeof color === "string" && color) {
    if (color.startsWith("var(")) return color;
    if (Object.hasOwn(PALETTE, color)) return PALETTE[color].css;
    if (/^(#|oklch\(|oklab\(|rgb\(|rgba\(|hsl\(|hsla\()/i.test(color.trim())) {
      return color.trim();
    }
  }

  if (typeof entity === "object" && !entity.id && !entity.name) {
    return fallback;
  }

  return PALETTE[hash_signature_token(entity)].css;
}
