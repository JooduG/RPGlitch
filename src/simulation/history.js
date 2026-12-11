/**
 * src/simulation/history.js
 * ============================================================================
 * 📜 TURN HISTORY & NARRATIVE TRANSCRIPT DOMAIN (Rank 1, pure simulation)
 * ============================================================================
 *
 * Core Responsibilities:
 * - Role & beat normalization (`canonicalize_role`, `normalize_history_beat`,
 *   `filter_narrative_messages`): maps raw log rows into clean dialogue/scene
 *   beats and filters out telemetry/ephemeral entries.
 * - Transcript reconstruction & summaries (`reconstruct_history_from_feed`,
 *   `build_turn_summary`, `calculate_turn_tempo`): rebuilds prompt-ready
 *   history windows and derives turn pacing tempo.
 * - Speaker & title utilities (`match_speaker_snapshots`,
 *   `decompose_story_title`): resolves cast snapshots and splits story titles.
 * - Write-guard predicates (`is_telemetry_meta`,
 *   `is_empty_narrative_message`): prevents empty or telemetry-only turns
 *   from polluting persisted logs.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, no Svelte runes, no IndexedDB, no DOM.
 * - Imports only Rank 0 (`@config`, `@utils`) and sibling `./intake-editor.js`.
 * ============================================================================
 */

import { CONTEXT_BUDGET, LENGTH_THRESHOLDS, ROLES, TEMPO_ROUNDS } from "@config";
import { collapse_whitespace, count_tokens, truncate_at_word } from "@utils";
import { CARETAKER_ROTATION } from "./dynamics.js";
import { strip_cognition_blocks } from "./intake-editor.js";

/**
 * Maps an entry/message role to its human-readable display label used in
 * history envelopes (`User` / `Fractal` / `Character`).
 * @param {string | null | undefined} role
 * @returns {"User" | "Fractal" | "Character"}
 */
function role_display_label(role) {
  const key = String(role || "").toLowerCase();
  if (key === "user" || key === "user_persona") return "User";
  if (key === "fractal") return "Fractal";
  return "Character";
}

/**
 * Resolves any raw role string to its canonical Sovereign RPGlitch role.
 *
 * @param {string|null|undefined} role
 * @returns {"user" | "ai" | "npc" | "fractal" | "system" | string}
 */
export function canonicalize_role(role) {
  const normalized = String(role || "")
    .toLowerCase()
    .trim();
  for (const [canonical, aliases] of Object.entries(ROLES)) {
    if (aliases.includes(normalized)) return canonical;
  }
  return normalized || "ai";
}

/**
 * Canonical normalizer for turn beats, simulation log rows, and narrative dialog.
 * Unifies role mapping, cognition stripping, whitespace normalization, speaker
 * attribution, and image attachments into a clean, frozen record.
 */
export function normalize_history_beat(entry, options = {}) {
  if (!entry || typeof entry !== "object") return null;

  const { include_cognition = false, normalize_whitespace = false, max_chars, text_source = "content", label_policy = "entry", label_fallback } = options;

  const raw_role = String(entry.role || "");
  const canonical_role = canonicalize_role(raw_role);

  const raw_text = text_source === "text" ? entry?.text : (entry?.content ?? entry?.text);
  let text = String(raw_text ?? "");
  if (!include_cognition) {
    text = strip_cognition_blocks(text);
  }
  text = text.trim();
  if (normalize_whitespace) {
    text = collapse_whitespace(text);
  }
  if (max_chars && max_chars > 0) {
    text = truncate_at_word(text, max_chars);
  }

  const fallback =
    label_fallback ??
    (label_policy === "visual" ? "narrator"
    : canonical_role === "user" ? "User"
    : canonical_role === "fractal" ? "Fractal"
    : "Character");

  const origin =
    label_policy === "visual" ?
      entry?.character_name || entry?.role || fallback
    : entry?.entity_id || entry?.origin || entry?.character_name || entry?.name || (entry?.role ? role_display_label(entry.role) : "") || fallback;

  const character_name = String(
    entry?.character_name || (canonical_role === "user" ? "You" : entry?.origin || entry?.name || (origin !== fallback ? origin : "")),
  ).trim();

  const attachments = Array.isArray(entry.attachments) ? Object.freeze([...entry.attachments]) : Object.freeze([]);
  const round = entry.round != null && Number.isFinite(Number(entry.round)) ? Number(entry.round) : null;
  const timestamp = entry.timestamp ?? entry.created_at ?? null;

  return Object.freeze({ role: canonical_role, raw_role, origin: String(origin), character_name, text, attachments, round, timestamp, raw_entry: entry });
}

/**
 * Filters a sequence of dialogue messages or log records to retain only narrative turns.
 * Strips out system messages.
 */
export function filter_narrative_messages(messages, options = {}) {
  if (!Array.isArray(messages) || messages.length === 0) return [];
  const { keep_resolved_image_rows = false } = options;

  return messages.filter((message) => {
    if (!message || message.role === "system") return false;
    const text = String(message.content ?? message.text ?? "").trim();
    if (!text && !message.meta?.is_prologue && !message.meta?.is_epilogue) {
      if (keep_resolved_image_rows && Array.isArray(message.attachments)) {
        const first_source = message.attachments[0]?.src;
        if (typeof first_source === "string" && first_source.trim()) return true;
      }
      return false;
    }
    return true;
  });
}

/**
 * Decomposes a flat story title into styled title parts matching active entities.
 * Highlights AI, User, and Fractal names with their signature colors.
 */
export function decompose_story_title(title, entities = {}) {
  if (!title || typeof title !== "string") return [{ text: "" }];
  const clean = title.trim();
  if (!clean) return [{ text: "" }];

  const { ai, user, fractal, get_color = () => "" } = entities;
  const matches = [];

  if (ai?.name) {
    const idx = clean.indexOf(ai.name);
    if (idx !== -1) {
      matches.push({ name: ai.name, color: get_color(ai), start: idx, end: idx + ai.name.length });
    }
  }
  if (user?.name && (!ai?.name || user.name !== ai.name)) {
    const idx = clean.indexOf(user.name);
    if (idx !== -1) {
      matches.push({ name: user.name, color: get_color(user), start: idx, end: idx + user.name.length });
    }
  }
  if (fractal?.name) {
    const idx = clean.indexOf(fractal.name);
    if (idx !== -1) {
      matches.push({ name: fractal.name, color: get_color(fractal), start: idx, end: idx + fractal.name.length });
    }
  }

  if (matches.length === 0) {
    return [{ text: clean }];
  }

  matches.sort((a, b) => a.start - b.start);

  const parts = [];
  let cursor = 0;
  for (const m of matches) {
    if (m.start > cursor) {
      parts.push({ text: clean.slice(cursor, m.start) });
    }
    if (m.start >= cursor) {
      parts.push({ text: m.name, color: m.color });
      cursor = m.end;
    }
  }
  if (cursor < clean.length) {
    parts.push({ text: clean.slice(cursor) });
  }

  return parts;
}

/**
 * Evaluates recent dialogue density and returns the calibrated Turn Tempo (beat budget).
 * Enforces dynamic conversational rhythm matching the newest round in history:
 * - Tiny (< 25 chars): 1 snappy beat
 * - Small (< 150 chars): 2 beats
 * - Medium (< 500 chars): 3 beats
 * - Expansive (>= 500 chars): 4 beats
 *
 * @param {Array<any>} [history=[]]
 * @returns {number} Allowed sentence / beat count
 */
export function calculate_turn_tempo(history = []) {
  if (!Array.isArray(history) || history.length === 0) return 2;

  const newest = history[history.length - 1];
  const text = typeof newest === "string" ? newest.trim() : (newest?.text || "").trim();
  if (!text) return 2;

  const len = text.length;
  if (len < LENGTH_THRESHOLDS.TINY) return 1;
  if (len < LENGTH_THRESHOLDS.SMALL) return 2;
  if (len < LENGTH_THRESHOLDS.EXPANSIVE) return 3;
  return 4;
}

/**
 * Builds a brief human-readable turn summary from the recent feed tail.
 *
 * @param {any[]} feed - Recent feed array
 * @param {number} round - Current round index
 * @returns {string}
 */
export function build_turn_summary(feed, round) {
  const tail = (feed || []).slice(-TEMPO_ROUNDS.SLOW);
  const counts = {};
  for (const m of tail) {
    if (!m || m.role === "system") continue;
    const role = m.role;
    counts[role] = (counts[role] || 0) + 1;
  }
  const parts = Object.entries(counts).map(([r, n]) => `${r}×${n}`);
  return `Turn ${round} complete - ${parts.length ? parts.join(", ") : "no messages recorded"}.`;
}

/**
 * Reconstructs clean Kernel dialogue history from the UI / simulation log feed.
 * Accepts both `.text` and `.content` payload shapes.
 *
 * @param {Array<object>} feed
 * @param {object} cast
 * @returns {Array<object>}
 */
export function reconstruct_history_from_feed(feed = [], cast = {}) {
  if (!Array.isArray(feed)) return [];

  const user_name = cast.user?.name || "USER";
  const ai_name = cast.ai?.name || "AI";
  const fractal_name = cast.fractal?.name || "WORLD";

  return feed
    .filter((entry) => {
      if (!entry || typeof (entry.text ?? entry.content) !== "string" || !String(entry.text ?? entry.content).trim()) {
        return false;
      }
      const caretaken = Array.isArray(entry.meta?.caretaken) ? entry.meta.caretaken : [];
      return !CARETAKER_ROTATION.every((key) => caretaken.includes(key));
    })
    .map((entry) => {
      let role;
      let origin = entry.character_name || entry.origin || "";

      if (entry.role === "user") {
        role = "user";
        origin = origin || user_name;
      } else if (entry.role === "fractal") {
        role = "fractal";
        origin = origin || fractal_name;
      } else if (entry.role === "system") {
        role = "system";
        origin = origin || "SYSTEM";
      } else {
        role = "ai";
        origin = origin || ai_name;
      }

      const caretaken = Array.isArray(entry.meta?.caretaken) ? [...entry.meta.caretaken] : [];
      return { id: entry.id ?? null, role, origin, text: String(entry.text ?? entry.content).trim(), round: Number(entry.round || 1), caretaken };
    });
}

/**
 * Builds the Caretaker's view of history:
 * - Entries in the newest `MIN_RECENT_ROUNDS` are marked `context_only: true` (read-only context).
 * - Older entries already stamped by `target` are omitted.
 * - Remaining older entries are returned for consolidation.
 * - Consolidatable entries are capped to `history_budget_tokens` (oldest-first):
 *   rows past the budget stay unmarked and drain FIFO on later runs, so a
 *   stalled cursor can no longer inflate `<RECENT>` past the context window.
 *
 * @param {Array<object>} history
 * @param {{ target: string, current_round: number, history_budget_tokens?: number }} options
 * @returns {Array<object>}
 */
export function select_caretaker_history(history = [], { target, current_round, history_budget_tokens = CONTEXT_BUDGET.CARETAKER_HISTORY_TOKENS } = {}) {
  if (!Array.isArray(history) || history.length === 0) return [];
  const cutoff = Number(current_round) - CONTEXT_BUDGET.MIN_RECENT_ROUNDS;
  const flagged = history.flatMap((h) => {
    const caretaken = Array.isArray(h?.caretaken) ? h.caretaken : [];
    if (Number(h?.round) > cutoff) return [{ ...h, context_only: true }];
    if (target && caretaken.includes(target)) return [];
    return [h];
  });
  const budget = Number(history_budget_tokens);
  if (!Number.isFinite(budget) || budget <= 0) return flagged;
  let used = 0;
  return flagged.filter((h) => {
    if (h?.context_only) return true;
    const cost = count_tokens(typeof h?.text === "string" ? h.text : "");
    if (used + cost > budget) return false;
    used += cost;
    return true;
  });
}

/**
 * Matches a speaker name against snapshot entities (trio + NPC cast, case-insensitive).
 * Accepts both UPPERCASE (`AI`/`USER`/`FRACTAL`/`NPCS`) and lowercase
 * (`ai`/`user`/`fractal`/`npcs`) snapshot key shapes.
 * Single shared core for log-time stamping and feed-time stamping.
 * @param {{ AI?: any, USER?: any, FRACTAL?: any, NPCS?: any, ai?: any, user?: any, fractal?: any, npcs?: any } | null} [snapshots]
 * @param {string} name - speaker display name (normalized internally)
 * @returns {string|null} canonical entity id
 */
export function match_speaker_snapshots(snapshots, name) {
  const key = String(name || "")
    .toLowerCase()
    .trim();
  if (!key || !snapshots || typeof snapshots !== "object") return null;
  const trio = [snapshots.AI ?? snapshots.ai, snapshots.USER ?? snapshots.user, snapshots.FRACTAL ?? snapshots.fractal];
  for (const candidate of trio) {
    if (candidate?.name && String(candidate.name).toLowerCase().trim() === key && candidate?.id) return String(candidate.id);
  }
  const npcs = snapshots.NPCS ?? snapshots.npcs;
  const npc_list =
    Array.isArray(npcs) ? npcs
    : npcs && typeof npcs === "object" ? Object.values(npcs)
    : [];
  for (const npc of npc_list) {
    if (npc?.name && String(npc.name).toLowerCase().trim() === key && npc?.id) return String(npc.id);
  }
  return null;
}

// ============================================================================
// [SHARED WRITE-GUARD PREDICATES - single home for story-library.js + Storymode.svelte write guards]
// ============================================================================

const TELEMETRY_MESSAGE_TYPES = new Set(["DYNAMICS_DELTA", "STORY_START", "VECTOR_RESOLUTION", "CONTINUUM_FORMATION", "MEMORY_FORMATION"]);

/**
 * Shared telemetry predicate (story-library.js + Storymode.svelte write guards).
 * @param {any} meta
 * @returns {boolean}
 */
export function is_telemetry_meta(meta) {
  return Boolean(meta) && (TELEMETRY_MESSAGE_TYPES.has(meta.type) || Boolean(meta.is_telemetry));
}

/**
 * Shared empty-write predicate (story-library.js + Storymode.svelte write guards).
 * @param {string} text
 * @param {{ attachments?: any[], meta?: any }} [options={}]
 * @returns {boolean}
 */
export function is_empty_narrative_message(text, { attachments = [], meta = {} } = {}) {
  return (
    typeof text === "string" &&
    !text.trim() &&
    (!attachments || attachments.length === 0) &&
    !meta?.is_prologue &&
    !meta?.is_epilogue &&
    !meta?.is_prologue_image &&
    !is_telemetry_meta(meta)
  );
}
