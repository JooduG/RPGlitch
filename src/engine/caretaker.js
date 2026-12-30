/**
 * @file src/engine/caretaker.js
 * Turn write-back and background Caretaker consolidation: entity snapshot
 * persistence, shrink-retry consolidation, past-memory dedup/supersede
 * embedding, and CONTINUUM_FORMATION telemetry cards.
 */

import { coerce_numeric_key, upsert_story_vectors } from "@data";
import { CONTEXT_BUDGET } from "@config";
import { FIELD_KEYS } from "@definitions";
import { embedder } from "@media";
import {
  apply_tagged_field_deltas,
  build_cast_map,
  extract_memory_candidates,
  find_superseded_memory_keys,
  parse_tagged_fields,
  quantize_int8,
  reconstruct_history_from_feed,
  resolve_caretaker_target,
  sanitize_for_embedding,
  scope_memory_id,
  select_caretaker_history,
} from "@simulation";
import { session } from "@state";
import { fnv1a_hash } from "@utils";
import { load_dequantized_vectors } from "./vectors.js";
import { run_memory_consolidation_step } from "./turns.js";
import { get_transport } from "./transport.js";

/**
 * Confirms the round counter, persists entities, and dispatches non-blocking
 * Turn 3 Caretaker consolidation.
 */
export async function write_back_turn_state({ ai, fractal, user, round, outcome, options = {} } = {}) {
  if (typeof round === "number") session.round = round;

  const save_promises = [session.active_ai, session.active_fractal, session.active_user]
    .filter((entity) => entity)
    .map((entity) => session.save_entity(entity, { story_only: true }));
  save_promises.push(session.save(session.round));

  await Promise.allSettled(save_promises);

  const prose = outcome?.character_turn?.prose || "";
  if (prose.trim() && !options.signal?.aborted) {
    const dispatched_story_id = session.active_id;
    const dispatched_round = Number(session.round ?? 0);
    dispatch_consolidation({ ai, user, fractal, story_id: dispatched_story_id, round: dispatched_round }, get_transport()).catch((error) => {
      console.warn("[Chrono] Caretaker background execution error:", error);
    });
  }
}

function eligible_ids_in(rows) {
  return rows.filter((h) => !h.context_only && h.id != null).map((h) => h.id);
}

async function run_caretaker_with_retry({ transport, round, entities, used_history, target_entity_key, signal }) {
  let caretaker_outcome = await run_memory_consolidation_step({ transport, round, entities, history: used_history, target_entity_key, signal });

  if (caretaker_outcome?.parse_succeeded || signal?.aborted) {
    return { caretaker_outcome, eligible_ids: eligible_ids_in(used_history) };
  }

  // Single shrink-retry (bug #6): an unparseable response on a long story
  // usually means truncation ate the format spec — retry once with the
  // context window plus only the newest eligible rows.
  const context_only = used_history.filter((h) => h?.context_only);
  const eligible_turns = used_history.filter((h) => !h?.context_only);
  const retry_rounds = new Set([...new Set(eligible_turns.map((h) => Number(h?.round)))].slice(-CONTEXT_BUDGET.MIN_RECENT_ROUNDS));
  const slim_history = [...context_only, ...eligible_turns.filter((h) => retry_rounds.has(Number(h?.round)))];
  if (slim_history.length >= used_history.length) {
    return { caretaker_outcome, eligible_ids: eligible_ids_in(used_history) };
  }

  console.warn(`[Caretaker] Retrying ${target_entity_key} with slim history (${slim_history.length}/${used_history.length} rows).`);
  caretaker_outcome = await run_memory_consolidation_step({ transport, round, entities, history: slim_history, target_entity_key, signal });
  return { caretaker_outcome, eligible_ids: eligible_ids_in(slim_history) };
}

async function dedup_and_embed_past_memories(current, delta, target_key, entities) {
  if (!embedder.ready || !session.active_id) return current;
  try {
    const existing_vectors_map = await load_dequantized_vectors(session.active_id);
    if (existing_vectors_map.size === 0) return current;

    const cast_map = build_cast_map([entities.AI, entities.USER, entities.FRACTAL]);
    const existing_entries = parse_tagged_fields(current);
    const existing_by_key = new Map(existing_entries.map((e) => [e.key, e]));
    const new_candidates = [];
    for (const candidate of extract_memory_candidates(delta)) {
      const existing_entry = existing_by_key.get(candidate.key.toUpperCase());
      const scoped_id = scope_memory_id(target_key, candidate.key);
      // Embed new keys, missing vectors, and changed facts under existing
      // keys; only an unchanged fact with a live vector is skipped.
      if (existing_entry && existing_vectors_map.has(scoped_id) && existing_entry.value.trim() === candidate.text.trim()) continue;
      const clean = sanitize_for_embedding(candidate.text, cast_map);
      if (!clean) continue;
      new_candidates.push({ candidate, clean });
    }
    if (new_candidates.length === 0) return current;

    const vecs = await embedder.embed(new_candidates.map((item) => item.clean));
    if (!Array.isArray(vecs)) return current;

    const model_key = embedder.get_model_key();
    const story_id_num = coerce_numeric_key(session.active_id);
    const now = Date.now();
    const superseded_keys = new Set();
    const vectors_to_upsert = [];

    for (let index = 0; index < new_candidates.length; index++) {
      const vec = vecs[index];
      if (!vec) continue;
      const { candidate, clean } = new_candidates[index];
      for (const old_key of find_superseded_memory_keys(vec, existing_vectors_map, target_key, 0.87, candidate.key)) {
        superseded_keys.add(old_key.toUpperCase());
      }
      const scoped_id = scope_memory_id(target_key, candidate.key);
      existing_vectors_map.set(scoped_id, vec);
      const { vec_i8, scale } = quantize_int8(vec);
      vectors_to_upsert.push({ memory_id: scoped_id, story_id: story_id_num, model_key, text_hash: fnv1a_hash(clean), scale, vec_i8, updated_at: now });
    }

    if (vectors_to_upsert.length > 0) {
      await upsert_story_vectors(vectors_to_upsert);
    }

    if (superseded_keys.size === 0) return current;

    let pruned = current;
    for (let i = existing_entries.length - 1; i >= 0; i--) {
      const entry = existing_entries[i];
      if (superseded_keys.has(entry.key)) {
        pruned = `${pruned.slice(0, entry.start)}${pruned.slice(entry.end)}`;
      }
    }
    return pruned.replace(/\s{2,}/g, " ").trim();
  } catch {
    // Skip supersede dedup silently on vector cache or embedder error.
    return current;
  }
}

async function emit_caretaker_telemetry_card(target_key, entry_round, entities, quadrant_updates, thought_process) {
  if (!session.active_id) return;
  try {
    await session.log_message("", "system", "Caretaker", {
      turn_type: "SYSTEM_TURN",
      round: entry_round,
      story_id: session.active_id,
      snapshots: { AI: entities.AI, USER: entities.USER, FRACTAL: entities.FRACTAL },
      meta: {
        type: "CONTINUUM_FORMATION",
        target: target_key,
        eternal: quadrant_updates.eternal.join(" "),
        present: quadrant_updates.present.join(" "),
        future: quadrant_updates.future.join(" "),
        past: quadrant_updates.past.join(" "),
        thought_process: thought_process || "",
      },
    });
  } catch (card_err) {
    console.warn("[Chrono] Failed to emit caretaker telemetry card:", card_err);
  }
}

/**
 * Runs Turn 3 Caretaker consolidation in the background and commits updated
 * quadrant brackets to active entity state and IndexedDB.
 */
// Single-flight consolidation: at most one Caretaker generation runs at a
// time. Dispatches arriving mid-run coalesce into a single follow-up pass
// over the freshest feed (latest request wins), and runs are decoupled from
// the originating turn's AbortSignal so a fast next send cannot kill them
// mid-stream. The rotation cursor is claimed synchronously at pass start so
// concurrent dispatches can never pick the same target, and passes apply
// strictly in dispatch order so older state can never overwrite newer. A
// started pass is never interrupted: it runs to completion or failure, so
// steady play consolidates every pass instead of losing the spent tokens.
let caretaker_active_run = null;
let caretaker_pending_request = null;
const caretaker_last_applied_round = new Map();
/** Consecutive parsed-but-empty passes per target; second strike drains the rows (see run_consolidation_pass). */
const caretaker_empty_streaks = new Map();

function dispatch_consolidation({ ai, user, fractal, history, story_id = null, round } = {}, transport) {
  const request = { ai, user, fractal, history, story_id, round, transport };
  if (caretaker_active_run) {
    caretaker_pending_request = request;
    return caretaker_active_run;
  }
  caretaker_active_run = (async () => {
    let current = request;
    try {
      while (current) {
        await run_consolidation_pass(current);
        current = caretaker_pending_request;
        caretaker_pending_request = null;
        if (current && current.story_id != null && String(session.active_id) !== String(current.story_id)) current = null;
      }
    } finally {
      caretaker_active_run = null;
    }
  })();
  return caretaker_active_run;
}

async function apply_caretaker_deltas({ target_entity, target_key, target_entity_key, caretaker_outcome, eligible_ids, context_round, entities }) {
  let has_changes = false;
  const quadrant_updates = { eternal: [], present: [], future: [], past: [] };

  for (const key of FIELD_KEYS) {
    const delta = caretaker_outcome.fields?.[key] || "";
    if (!delta) continue;
    let current = typeof target_entity[key] === "string" ? target_entity[key] : "";
    if (key === "past") {
      current = await dedup_and_embed_past_memories(current, delta, target_key, entities);
    }
    target_entity[key] = apply_tagged_field_deltas(current, delta);
    quadrant_updates[key.split("_")[0]].push(delta);
    has_changes = true;
  }

  if (has_changes) {
    caretaker_empty_streaks.delete(target_entity_key);
    await session.save_entity(target_entity, { story_only: true });
    // Mark rows taken only once a change actually landed: parsed-but-empty
    // passes leave their rows eligible so the next same-target pass can
    // still record facts this pass declined to write.
    await session.mark_caretaken?.(eligible_ids, target_entity_key);
    caretaker_last_applied_round.set(target_entity_key, context_round);
    await emit_caretaker_telemetry_card(target_key, Number(context_round ?? 0), entities, quadrant_updates, caretaker_outcome._thought_process);
    return;
  }

  // Parsed-but-empty: first strike leaves rows eligible (drive-5 #3);
  // a second consecutive empty pass for the same target marks them taken
  // so a model that keeps declining the same head rows cannot freeze
  // the FIFO forever.
  const strikes = (caretaker_empty_streaks.get(target_entity_key) ?? 0) + 1;
  if (strikes >= 2) {
    caretaker_empty_streaks.delete(target_entity_key);
    await session.mark_caretaken?.(eligible_ids, target_entity_key);
  } else {
    caretaker_empty_streaks.set(target_entity_key, strikes);
  }
}

async function run_consolidation_pass({ ai, user, fractal, history, story_id = null, round, transport } = {}) {
  const dispatched_story_id = story_id ?? session.active_id;
  if (session.active_id !== dispatched_story_id) {
    console.warn(`[Caretaker] Skipped pass: active story changed (${session.active_id} !== ${dispatched_story_id}).`);
    return;
  }

  const claimed_cursor = Number(session.back_shot_cursor) || 0;

  const entities = { AI: ai ?? session.active_ai, USER: user ?? session.active_user, FRACTAL: fractal ?? session.active_fractal };
  const context_history =
    Array.isArray(history) ? history : reconstruct_history_from_feed(session.feed || [], { user: entities.USER, ai: entities.AI, fractal: entities.FRACTAL });
  const context_round = typeof round === "number" ? round : Number(session.round ?? 0);

  try {
    const target_entity_key = resolve_caretaker_target(claimed_cursor);
    const used_history = select_caretaker_history(context_history, {
      target: target_entity_key,
      current_round: context_round,
      max_rounds: CONTEXT_BUDGET.MAX_BATCH_ROUNDS,
    });

    if (eligible_ids_in(used_history).length === 0) {
      console.warn(
        `[Caretaker] Skipped ${target_entity_key} at round ${context_round}: no eligible rows outside recent window (${CONTEXT_BUDGET.MIN_RECENT_ROUNDS} rounds).`,
      );
      return;
    }

    session.back_shot_cursor = claimed_cursor + 1;

    let caretaker_result;
    try {
      caretaker_result = await run_caretaker_with_retry({ transport, round: context_round, entities, used_history, target_entity_key, signal: null });
    } catch (error) {
      if (error?.name === "AbortError") {
        // Aborted pass (only reachable via a caller abort): release the
        // rotation claim so the same target and rounds are retried in the
        // next dispatch instead of being burned as an unparseable pass.
        if (Number(session.back_shot_cursor) === claimed_cursor + 1) {
          session.back_shot_cursor = claimed_cursor;
        }
        console.warn(`[Caretaker] Skipped ${target_entity_key} at round ${context_round}: pass aborted.`);
        return;
      }
      throw error;
    }
    const { caretaker_outcome, eligible_ids } = caretaker_result;

    if (!caretaker_outcome?.target) {
      console.warn(`[Caretaker] Skipped pass at round ${context_round}: outcome missing target.`);
      return;
    }

    if (!caretaker_outcome.parse_succeeded) {
      console.warn(`[Caretaker] Caretaker response unparseable for ${caretaker_outcome.target} — advancing cursor to prevent slot starvation.`, {
        raw_length: caretaker_outcome.raw?.length || 0,
        raw_preview: caretaker_outcome.raw?.slice(0, 120) || "",
      });
      // Double-unparseable (initial + slim retry both failed): the same rows
      // resent next cycle would fail the same way, freezing the FIFO head.
      // Mark this pass's rows taken for this target so newer rows can drain;
      // other targets still see these rows in their own passes.
      caretaker_empty_streaks.delete(target_entity_key);
      await session.mark_caretaken?.(eligible_ids_in(used_history), target_entity_key);
      return;
    }

    if (dispatched_story_id != null && String(session.active_id) !== String(dispatched_story_id)) {
      console.warn(`[Caretaker] Skipped ${target_entity_key} after generation: active story changed (${session.active_id} !== ${dispatched_story_id}).`);
      return;
    }

    const last_applied_round = caretaker_last_applied_round.get(target_entity_key) ?? -1;
    if (context_round < last_applied_round) {
      console.warn(`[Caretaker] Skipped ${target_entity_key} at round ${context_round}: stale round (< last applied ${last_applied_round}).`);
      return;
    }

    const target_key = caretaker_outcome.target.toUpperCase();
    const target_entity =
      target_key === "USER" ? session.active_user
      : target_key === "FRACTAL" ? session.active_fractal
      : session.active_ai;
    if (!target_entity) {
      console.warn(`[Caretaker] Skipped ${target_key} at round ${context_round}: active target entity missing.`);
      return;
    }

    await apply_caretaker_deltas({ target_entity, target_key, target_entity_key, caretaker_outcome, eligible_ids, context_round, entities });
  } catch (caretaker_err) {
    console.warn(`[Caretaker] Caretaker execution warning: ${caretaker_err?.message || caretaker_err}`);
  }
}
