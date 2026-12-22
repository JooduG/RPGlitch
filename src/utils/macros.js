/**
 * @file src/utils/macros.js
 * Entity-aware `@TOKEN` macro resolution and canonical `@HANDLE` handle utilities
 * for simulation prompts, schema validation, and display segments.
 */

import { LENGTH_THRESHOLDS } from "@config";
import { MENTION_TOKEN_RE, as_string } from "./text.js";

/** Reserved perspective/role tokens intercepted by `resolve_role_token` and `match_entity_in_roster`. */
const RESERVED_MACRO_TOKENS = Object.freeze(["USER", "CHAR", "AI", "FRACTAL", "TARGET", "SPEAKER", "ME", "OWNER", "LISTENER", "YOU"]);

const RESERVED_MACRO_TOKEN_SET = new Set(RESERVED_MACRO_TOKENS);

export const FALLBACK_LABELS = Object.freeze({ user: "the traveler", you: "the traveler", fractal: "the realm", char: "the companion" });

/**
 * Returns true if the given handle collides with a built-in role macro token.
 * @param {any} raw
 * @returns {boolean}
 */
export function is_reserved_macro_token(raw) {
  return RESERVED_MACRO_TOKEN_SET.has(sanitize_entity_id(raw));
}

/**
 * Normalizes a raw string into a canonical uppercase entity handle slug.
 * Pass `{ trim_trailing: false }` for live `<input>` handlers so users can type `_` / `-` mid-handle.
 * @param {any} raw
 * @param {{ trim_trailing?: boolean }} [options={}]
 * @returns {string}
 */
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

/**
 * Normalizes bracket strings by uppercasing all inline `@TARGET` tokens inside `[...]` brackets.
 * @param {string} text
 * @returns {string}
 */
export function normalize_relational_brackets(text) {
  if (typeof text !== "string" || !text.includes("@")) return text || "";
  let result = "";
  let index = 0;
  while (index < text.length) {
    if (text[index] === "[") {
      let depth = 1;
      let cursor = index + 1;
      while (cursor < text.length && depth > 0) {
        if (text[cursor] === "[") depth++;
        else if (text[cursor] === "]") depth--;
        cursor++;
      }
      if (depth === 0) {
        result += text.slice(index, cursor).replace(MENTION_TOKEN_RE, (_, target) => `@${target.toUpperCase()}`);
        index = cursor;
        continue;
      }
    }
    result += text[index];
    index++;
  }
  return result;
}

export function create_relational_context({ me = null, you = null, speaker = null, listener = null, owner = null, target = null, witnesses = [] } = {}) {
  return Object.freeze({
    me,
    you,
    speaker,
    listener,
    owner,
    target,
    witnesses: Object.freeze(Array.isArray(witnesses) ? [...witnesses] : []),
    is_relational_context: true,
  });
}

function entity_ids_match(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (!a.id || !b.id) return false;
  return String(a.id).trim().toUpperCase() === String(b.id).trim().toUpperCase();
}

function resolve_owner_perspective(owner, entities = {}) {
  if (!owner) return null;
  if (owner.type === "user" || entity_ids_match(owner, entities?.USER)) return "user";
  if (entity_ids_match(owner, entities?.AI)) return "ai";
  if (owner.type === "fractal" || entity_ids_match(owner, entities?.FRACTAL)) return "fractal";
  if (owner.id) return `entity:${owner.id}`;
  return null;
}

function build_macro_state(owner_or_context, entities = {}, context = {}) {
  const rel_ctx =
    owner_or_context?.is_relational_context ? owner_or_context
    : context?.is_relational_context ? context
    : create_relational_context({ owner: owner_or_context, speaker: context?.speaker, listener: context?.listener, target: context?.target });

  const owner = rel_ctx.owner || (!owner_or_context?.is_relational_context ? owner_or_context : null) || rel_ctx.me;
  const ai_entity = entities.AI || null;
  const user_entity = entities.USER || null;
  const fractal_entity = entities.FRACTAL || null;
  const perspective = resolve_owner_perspective(owner, entities);

  const speaker_entity =
    rel_ctx.speaker ||
    rel_ctx.me ||
    context.speaker ||
    (perspective === "user" ? user_entity
    : perspective === "ai" ? ai_entity
    : perspective === "fractal" ? fractal_entity
    : owner || ai_entity);

  const listener_entity = rel_ctx.listener || rel_ctx.you || context.listener || (perspective === "user" ? ai_entity : user_entity);

  return { rel_ctx, owner, ai_entity, user_entity, fractal_entity, perspective, speaker_entity, listener_entity };
}

/**
 * Formats an entity's canonical uppercase `@HANDLE` handle for display segments and graph nodes.
 * @param {any} entity
 * @param {string} [fallback_token=""]
 * @returns {string}
 */
export function format_entity_handle(entity, fallback_token = "") {
  for (const candidate of [entity?.handle, entity?.id, fallback_token, entity?.name]) {
    const cleaned = sanitize_entity_id(candidate);
    if (cleaned) return "@" + cleaned;
  }
  return "@";
}

/**
 * Resolves a concrete `@ENTITY` token or slug against ambient role slots and `entities.ALL`.
 * Shared across `macros.js`, `BracketList.svelte`, and `RelationalGraph.svelte`.
 * @param {string} raw_token
 * @param {{ AI?: any, USER?: any, FRACTAL?: any, ALL?: any[] }} [entities={}]
 * @param {any} [owner=null]
 * @returns {any | null}
 */
export function match_entity_in_roster(raw_token, entities = {}, owner = null) {
  const token_lc = String(raw_token || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();
  if (!token_lc) return null;

  if (token_lc === "user" && entities?.USER) return entities.USER;
  if ((token_lc === "char" || token_lc === "ai") && entities?.AI) return entities.AI;
  if (token_lc === "fractal" && entities?.FRACTAL) return entities.FRACTAL;

  const spaced_token = token_lc.replace(/_/g, " ");
  const token_words = spaced_token.split(/\s+/);
  const extra = Array.isArray(entities?.ALL) ? entities.ALL : [];
  const candidates = [entities?.AI, entities?.USER, entities?.FRACTAL, owner, ...extra].filter(Boolean);

  const exact = candidates.find((cand) => {
    const cand_id = String(cand.id || "")
      .trim()
      .toLowerCase();
    const cand_handle = String(cand.handle || "")
      .trim()
      .toLowerCase();
    const cand_name = String(cand.name || "")
      .trim()
      .toLowerCase();
    return (
      cand_id === token_lc ||
      cand_id === spaced_token ||
      cand_handle === token_lc ||
      cand_handle === spaced_token ||
      cand_name === token_lc ||
      cand_name === spaced_token
    );
  });
  if (exact) return exact;

  return (
    candidates.find((cand) => {
      const cand_name = String(cand.name || "")
        .trim()
        .toLowerCase();
      if (!cand_name) return false;
      const name_words = cand_name.split(/\s+/);
      if (name_words.includes(spaced_token)) return true;
      return token_words.length > 1 && token_words.every((word) => name_words.includes(word));
    }) || null
  );
}

function resolve_role_token(token, state) {
  const { rel_ctx, owner, ai_entity, user_entity, fractal_entity, perspective, speaker_entity, listener_entity } = state;

  if (token === "USER") return { matched: true, entity: user_entity, fallback_text: FALLBACK_LABELS.user };
  if (token === "CHAR") return { matched: true, entity: ai_entity, fallback_text: FALLBACK_LABELS.char };
  if (token === "FRACTAL") return { matched: true, entity: fractal_entity, fallback_text: FALLBACK_LABELS.fractal };
  if (token === "TARGET") return { matched: true, entity: rel_ctx.target || null, fallback_text: null };

  if (token === "SPEAKER" || token === "ME" || token === "OWNER") {
    const chosen = token === "ME" && rel_ctx.me ? rel_ctx.me : speaker_entity;
    if (chosen?.name || chosen?.id) return { matched: true, entity: chosen, fallback_text: null };
    if (perspective === "ai") return { matched: true, entity: ai_entity, fallback_text: FALLBACK_LABELS.char };
    if (perspective === "user") return { matched: true, entity: user_entity, fallback_text: FALLBACK_LABELS.user };
    if (perspective === "fractal") return { matched: true, entity: fractal_entity, fallback_text: FALLBACK_LABELS.fractal };
    if (owner?.name || owner?.id) return { matched: true, entity: owner, fallback_text: null };
    if (owner) return { matched: true, entity: null, fallback_text: owner.type === "fractal" ? "this fractal" : "this character" };
    return { matched: true, entity: null, fallback_text: null };
  }

  if (token === "LISTENER" || token === "YOU") {
    const chosen = token === "YOU" && rel_ctx.you ? rel_ctx.you : listener_entity;
    if (chosen?.name || chosen?.id) return { matched: true, entity: chosen, fallback_text: null };
    if (perspective === "ai") return { matched: true, entity: user_entity, fallback_text: FALLBACK_LABELS.user };
    if (perspective === "user") return { matched: true, entity: ai_entity, fallback_text: FALLBACK_LABELS.char };
    if (perspective === "fractal") {
      const ai_name = ai_entity?.name?.trim() || FALLBACK_LABELS.char;
      const user_name = user_entity?.name?.trim() || FALLBACK_LABELS.user;
      return { matched: true, entity: null, fallback_text: `${ai_name} and ${user_name}` };
    }
    if (perspective?.startsWith("entity:")) {
      if (user_entity?.name || user_entity?.id) return { matched: true, entity: user_entity, fallback_text: FALLBACK_LABELS.user };
      if (ai_entity?.name || ai_entity?.id) return { matched: true, entity: ai_entity, fallback_text: FALLBACK_LABELS.char };
    }
    return { matched: true, entity: user_entity, fallback_text: FALLBACK_LABELS.you };
  }

  return { matched: false, entity: null, fallback_text: null };
}

export function parse_macros(text, owner_or_context, entities = {}, context = {}) {
  if (!text || !entities) return text || "";
  const state = build_macro_state(owner_or_context, entities, context);

  return text.replace(MENTION_TOKEN_RE, (match, raw_token) => {
    const { matched, entity, fallback_text } = resolve_role_token(raw_token.toUpperCase(), state);
    if (!matched) return match;
    if (entity?.name) return entity.name;
    return fallback_text ?? match;
  });
}

export function resolve_display_macro_segments(text, owner, entities = {}, context = {}) {
  if (!text) return [];
  const state = build_macro_state(owner, entities, context);
  const segments = [];
  const source = String(text);
  let last = 0;

  for (const match of source.matchAll(MENTION_TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > last) {
      segments.push({ text: source.slice(last, index), macro: null, entity: null });
    }

    const raw_token = match[1];
    const role_result = resolve_role_token(raw_token.toUpperCase(), state);
    const resolved_entity = role_result.matched ? role_result.entity : match_entity_in_roster(raw_token, entities, state.owner);

    let label;
    let entity = null;
    if (resolved_entity?.name?.trim() || resolved_entity?.id) {
      entity = resolved_entity;
      label = format_entity_handle(resolved_entity, raw_token);
    } else if (role_result.matched && role_result.fallback_text) {
      label = role_result.fallback_text;
    } else {
      label = `@${raw_token}`;
    }

    segments.push({ text: label, macro: raw_token, entity });
    last = index + match[0].length;
  }

  if (last < source.length) {
    segments.push({ text: source.slice(last), macro: null, entity: null });
  }
  return segments;
}

/** Normalizes entity type into "fractal" or "character". */
export function resolve_entity_type(type) {
  return type === "fractal" ? "fractal" : "character";
}

const MASK_EXCLUDED_TOKENS = new Set(["the", "and", "von", "van", "sir", "lord", "lady", "dr"]);

function escape_regex_literal(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Masks entity names, multi-word name tokens (length >= 3, excluding articles/honorifics),
 * handles, and `@handle` mentions with their `FALLBACK_LABELS` counterparts.
 *
 * @param {string} text
 * @param {{ AI?: any, USER?: any, FRACTAL?: any, ai?: any, user?: any, fractal?: any }} [entities={}]
 * @returns {string}
 */
export function mask_entity_names(text, entities = {}) {
  text = as_string(text);

  const slots = [
    { entity: entities?.AI || entities?.ai, label: FALLBACK_LABELS.char },
    { entity: entities?.USER || entities?.user, label: FALLBACK_LABELS.user },
    { entity: entities?.FRACTAL || entities?.fractal, label: FALLBACK_LABELS.fractal },
  ];

  const seen = new Set();
  const patterns = [];

  const push_pattern = (token, label, is_handle = false) => {
    const clean = String(token || "").trim();
    if (!clean) return;
    const dedup_key = `${is_handle ? "@" : ""}${clean.toLowerCase()}`;
    if (seen.has(dedup_key)) return;
    seen.add(dedup_key);
    patterns.push({ token: clean, label, is_handle });
  };

  for (const { entity, label } of slots) {
    if (!entity) continue;
    const name = typeof entity.name === "string" ? entity.name.trim() : "";
    if (name) {
      push_pattern(name, label, false);
      for (const part of name.split(/[\s-]+/)) {
        if (part.length >= 3 && !MASK_EXCLUDED_TOKENS.has(part.toLowerCase())) {
          push_pattern(part, label, false);
        }
      }
    }

    const raw_handle = String(entity.handle || entity.id || "")
      .trim()
      .replace(/^@+/, "");
    if (raw_handle) {
      push_pattern(raw_handle, label, true);
      if (raw_handle.length >= 3 && !MASK_EXCLUDED_TOKENS.has(raw_handle.toLowerCase())) {
        push_pattern(raw_handle, label, false);
      }
    }
  }

  if (patterns.length === 0) return text;

  patterns.sort((a, b) => b.token.length + (b.is_handle ? 1 : 0) - (a.token.length + (a.is_handle ? 1 : 0)));

  let result = text;
  // Substituted labels are parked behind sentinels until every pattern has
  // run: a later pattern must never re-match words inside an earlier label
  // ("the companion" -> "the the traveler" when USER is named Companion).
  const parked_labels = [];
  for (const { token, label, is_handle } of patterns) {
    const escaped = escape_regex_literal(token);
    const regex = is_handle ? new RegExp(`@${escaped}\\b`, "gi") : new RegExp(`\\b${escaped}\\b`, "gi");
    result = result.replace(regex, () => {
      const sentinel = `\uFDD0${parked_labels.length}\uFDD1`;
      parked_labels.push(label);
      return sentinel;
    });
  }
  result = result.replace(/\uFDD0(\d+)\uFDD1/g, (_match, index) => parked_labels[Number(index)] ?? _match);
  return result;
}
