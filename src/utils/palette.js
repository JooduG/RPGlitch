/**
 * @file src/utils/palette.js
 * Pure deterministic entity signature color and label resolution over generated design tokens.
 */

import { fnv1a_hash } from "./math.js";
import { PALETTE, PALETTE_CSS_VARIABLES, SIGNATURE_COLORS } from "./tokens.js";

/**
 * Resolves a raw hex or `var(...)` string to its CSS custom property token.
 * @param {string | null | undefined} color
 * @returns {string | null}
 */
function resolve_token(color) {
  if (typeof color !== "string" || !color) return null;
  if (color.startsWith("var(")) return color;
  return PALETTE_CSS_VARIABLES[color] || null;
}

/**
 * Resolves the human-readable palette label from a hex or CSS variable string.
 * @param {string | null | undefined} color_value
 * @returns {string}
 */
function get_color_name(color_value) {
  if (typeof color_value !== "string" || !color_value) return "";

  const match = Object.entries(PALETTE).find(([, value]) => value.toLowerCase() === color_value.toLowerCase());
  if (match) return match[0];

  if (color_value.startsWith("var(")) {
    const matched_hex = Object.entries(PALETTE_CSS_VARIABLES).find(([, value]) => value === color_value)?.[0];
    if (matched_hex) return get_color_name(matched_hex);
  }

  return "";
}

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
 * Resolves a case-insensitive key in `PALETTE`.
 * @param {string | null | undefined} color
 * @returns {string | null}
 */
function lookup_palette_key(color) {
  if (!color || typeof color !== "string") return null;
  if (PALETTE[color]) return color;
  const lower = color.trim().toLowerCase();
  return Object.keys(PALETTE).find((k) => k.toLowerCase() === lower) || null;
}

/**
 * Returns the human-readable palette label for an entity's signature color.
 * @param {{ signature_color?: string, name?: string, tags?: string[], id?: string } | string | null | undefined} entity
 * @returns {string}
 */
export function get_signature_label(entity) {
  if (!entity) return "Frozen";
  const color = typeof entity === "object" ? entity.signature_color : String(entity);

  const palette_key = lookup_palette_key(color);
  if (palette_key) return palette_key;

  if (color) {
    const name = get_color_name(color);
    if (name) return name;
  }

  const hash = fnv1a_hash(build_entity_seed(entity));
  return SIGNATURE_COLORS[hash % SIGNATURE_COLORS.length];
}

/**
 * Resolves the CSS color variable or literal color string for an entity.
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

  if (color) {
    const token = resolve_token(color);
    if (token) return token;

    const palette_key = lookup_palette_key(color);
    if (palette_key) {
      const value = PALETTE[palette_key];
      return resolve_token(value) || value;
    }

    if (typeof color === "string" && /^(#|oklch\(|oklab\(|rgb\(|rgba\(|hsl\(|hsla\()/i.test(color.trim())) {
      return color.trim();
    }
  }

  if (typeof entity === "object" && !entity.id && !entity.name) {
    return fallback;
  }

  const hash = fnv1a_hash(build_entity_seed(entity));
  const key = SIGNATURE_COLORS[hash % SIGNATURE_COLORS.length];
  const hex = PALETTE[key];
  return resolve_token(hex) || hex;
}
