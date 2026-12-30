// src/utils/macros.js
import { LENGTH_THRESHOLDS } from "@config";
import { MENTION_TOKEN_RE } from "./text.js";

export const RESERVED_MACROS = new Set(["USER", "CHAR", "AI", "FRACTAL", "TARGET", "SPEAKER", "ME", "OWNER", "LISTENER", "YOU"]);
const MASK_SKIP = new Set(["the", "and", "von", "van", "sir", "lord", "lady", "dr"]);

export const FALLBACK_LABELS = { user: "the traveler", char: "the companion", fractal: "the realm" };

// ── Handles ───────────────────────────────────────────────────────────────────

export function sanitize_entity_id(raw, { trim_trailing = true } = {}) {
  const base = String(raw ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");

  const cleaned = (trim_trailing ? base.trim() : base.trimStart())
    .toUpperCase()
    .replace(/\s*([_-])\s*/g, "$1")
    .replace(/\s+/g, "_")
    .replace(/[^A-Z0-9_-]/g, "")
    .replace(/^[_-]+/, "")
    .slice(0, LENGTH_THRESHOLDS.HANDLE_MAX);

  return trim_trailing ? cleaned.replace(/[_-]+$/, "") : cleaned;
}

export function is_reserved_macro(raw) {
  return RESERVED_MACROS.has(sanitize_entity_id(raw));
}

export function format_entity_handle(entity, fallback = "") {
  for (const candidate of [entity?.handle, entity?.id, fallback, entity?.name]) {
    const cleaned = sanitize_entity_id(candidate);
    if (cleaned) return "@" + cleaned;
  }
  return "@";
}

// ── Roster & Role Resolution ──────────────────────────────────────────────────

export function match_entity_in_roster(raw_token, entities = {}, owner = null) {
  const token = String(raw_token || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();
  if (!token) return null;

  if (token === "user" && entities.USER) return entities.USER;
  if ((token === "char" || token === "ai") && entities.AI) return entities.AI;
  if (token === "fractal" && entities.FRACTAL) return entities.FRACTAL;

  const spaced = token.replace(/_/g, " ");
  const words = spaced.split(/\s+/);
  const candidates = [entities.AI, entities.USER, entities.FRACTAL, owner, ...(entities.ALL || [])].filter(Boolean);

  const exact = candidates.find((c) =>
    [c.id, c.handle, c.name].some((v) => {
      const s = String(v || "")
        .trim()
        .toLowerCase();
      return s && (s === token || s === spaced);
    }),
  );
  if (exact) return exact;

  return (
    candidates.find((c) => {
      const name_words = String(c.name || "")
        .trim()
        .toLowerCase()
        .split(/\s+/);
      return name_words.includes(spaced) || (words.length > 1 && words.every((w) => name_words.includes(w)));
    }) || null
  );
}

function same_entity(a, b) {
  if (!a || !b) return false;
  return a === b || (Boolean(a.id && b.id) && String(a.id).toUpperCase() === String(b.id).toUpperCase());
}

function resolve_role(token, entities, ctx) {
  const { AI, USER, FRACTAL } = entities;
  const owner = ctx.owner || null;
  const is_user = owner?.type === "user" || same_entity(owner, USER);
  const is_fractal = owner?.type === "fractal" || same_entity(owner, FRACTAL);

  if (token === "USER") return { entity: USER, fallback: FALLBACK_LABELS.user };
  if (token === "CHAR" || token === "AI") return { entity: AI, fallback: FALLBACK_LABELS.char };
  if (token === "FRACTAL") return { entity: FRACTAL, fallback: FALLBACK_LABELS.fractal };
  if (token === "TARGET") return { entity: ctx.target || null, fallback: null };

  if (token === "SPEAKER" || token === "ME" || token === "OWNER") {
    const entity = ctx.speaker || owner || AI;
    const fallback =
      is_user ? FALLBACK_LABELS.user
      : is_fractal ? FALLBACK_LABELS.fractal
      : FALLBACK_LABELS.char;
    return { entity, fallback };
  }

  if (token === "LISTENER" || token === "YOU") {
    const explicit = ctx.listener || ctx.target;
    if (explicit) return { entity: explicit, fallback: null };
    if (is_fractal) {
      return { entity: null, fallback: `${AI?.name?.trim() || FALLBACK_LABELS.char} and ${USER?.name?.trim() || FALLBACK_LABELS.user}` };
    }
    return is_user ? { entity: AI, fallback: FALLBACK_LABELS.char } : { entity: USER, fallback: FALLBACK_LABELS.user };
  }

  return null;
}

// ── Macro Expansion & Display Segments ────────────────────────────────────────

export function parse_macros(text, entities = {}, ctx = {}) {
  if (typeof text !== "string" || !text) return "";

  return text.replace(MENTION_TOKEN_RE, (match, raw_token) => {
    const role = resolve_role(raw_token.toUpperCase(), entities, ctx);
    if (!role) return match;
    return role.entity?.name || role.fallback || match;
  });
}

export function resolve_display_macro_segments(text, entities = {}, ctx = {}) {
  if (!text) return [];
  const source = String(text);
  const segments = [];
  let last = 0;

  for (const match of source.matchAll(MENTION_TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ text: source.slice(last, index), macro: null, entity: null });

    const raw_token = match[1];
    const role = resolve_role(raw_token.toUpperCase(), entities, ctx);
    const resolved = role ? role.entity : match_entity_in_roster(raw_token, entities, ctx.owner);

    const has_entity = Boolean(resolved?.name?.trim() || resolved?.id);
    segments.push({
      text: has_entity ? format_entity_handle(resolved, raw_token) : role?.fallback || `@${raw_token}`,
      macro: raw_token,
      entity: has_entity ? resolved : null,
    });
    last = index + match[0].length;
  }

  if (last < source.length) segments.push({ text: source.slice(last), macro: null, entity: null });
  return segments;
}

// ── Name Masking ──────────────────────────────────────────────────────────────

export function mask_entity_names(text, entities = {}) {
  if (typeof text !== "string" || !text) return "";

  const entries = [];
  const labels = new Map();

  const add = (raw, label, is_handle = false) => {
    const token = String(raw || "").trim();
    if (!token) return;
    const key = (is_handle ? "@" : "") + token.toLowerCase();
    if (labels.has(key)) return;
    labels.set(key, label);
    entries.push({ token, is_handle });
  };

  for (const [entity, label] of [
    [entities.AI, FALLBACK_LABELS.char],
    [entities.USER, FALLBACK_LABELS.user],
    [entities.FRACTAL, FALLBACK_LABELS.fractal],
  ]) {
    if (!entity) continue;
    const name = String(entity.name || "").trim();
    if (name) {
      add(name, label);
      for (const part of name.split(/[\s-]+/)) {
        if (part.length >= 3 && !MASK_SKIP.has(part.toLowerCase())) add(part, label);
      }
    }
    const handle = String(entity.handle || entity.id || "")
      .trim()
      .replace(/^@+/, "");
    if (handle) {
      add(handle, label, true);
      if (handle.length >= 3 && !MASK_SKIP.has(handle.toLowerCase())) add(handle, label);
    }
  }

  if (!entries.length) return text;

  entries.sort((a, b) => b.token.length + Number(b.is_handle) - (a.token.length + Number(a.is_handle)));

  const pattern = entries
    .map(({ token, is_handle }) => {
      const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return is_handle ? `@${escaped}\\b` : `\\b${escaped}\\b`;
    })
    .join("|");

  return text.replace(new RegExp(pattern, "gi"), (match) => labels.get(match.toLowerCase()) ?? match);
}
