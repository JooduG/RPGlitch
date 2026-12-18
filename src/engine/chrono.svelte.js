/**
 * @file src/engine/chrono.svelte.js
 * Unified turn chrono: session facade (start/send/retry/continue/stop) plus
 * stateful turn orchestration (execution, persistence, caretaker) plus
 * opening/closing beats. Single re-entrancy guard, no orphan retry, no
 * escalation timer — the transport gate owns reliability.
 */

import {
  coerce_numeric_key,
  normalize_entity,
  load_story_vectors,
  prune_legacy_vectors,
  upsert_story_vectors,
  create_from_selection,
  regenerate as regenerate_trailing_turns,
  send as send_user_turn,
} from "@data";
import { CONTEXT_BUDGET } from "@config";
import { ENTITY_TAXONOMY, TEMPORAL_KEYS } from "@definitions";
import { Audio, embedder } from "@media";
import {
  NEUTRAL_CALIBRATION_SAMPLES,
  SENSORY_POLES,
  apply_tagged_field_deltas,
  audit_turn_lawfulness,
  build_sensory_basis,
  compile_prompt,
  dequantize_int8,
  evaluate_round_physics,
  extract_memory_candidates,
  find_superseded_memory_keys,
  pair_causal_rounds,
  parse_tagged_fields,
  parse_think_block,
  quantize_int8,
  reconstruct_history_from_feed,
  resolve_caretaker_target,
  resolve_image_beat,
  sanitize_for_embedding,
  scope_memory_id,
  select_caretaker_history,
} from "@simulation";
import { app, execution, session } from "@state";
import { create_prefill_suppressing_writer, fnv1a_hash, mask_entity_names } from "@utils";
import { capture_prologue_image, capture_story_image } from "./scenography.js";
import { continue_generation_step, resolve_continuation_separator, run_generation_step, run_memory_consolidation_step, run_round } from "./turns.js";
import { get_transport, is_abort_error } from "./transport.js";

// 1. Single turn guard

let _turn_in_flight = false;

/**
 * Resets the turn re-entrancy guard during abort recovery and test beforeEach
 * hooks so a failed turn never wedges subsequent turns.
 */
export function reset_turn_scope() {
  _turn_in_flight = false;
}

function begin_turn_scope() {
  if (_turn_in_flight) throw new Error("Simulation is locked or actively generating.");
  _turn_in_flight = true;
}

function end_turn_scope() {
  _turn_in_flight = false;
}

// 2. Turn context + persistence helpers

function clone_entity_for_turn(source) {
  return normalize_entity(source || {});
}

function create_first_chunk_stager(ai_quadrant) {
  let staged = false;
  return () => {
    if (staged) return;
    staged = true;
    execution.generating_entity = {
      type: "ai",
      name: ai_quadrant.name || "AI",
      avatar: ai_quadrant.profile_picture || null,
      color: ai_quadrant.signature_color || null,
    };
  };
}

function build_cast_map(entities = {}) {
  const cast_map = {};
  for (const e of [entities.AI, entities.USER, entities.FRACTAL]) {
    const slug = e?.handle || e?.id;
    if (slug && e?.name) cast_map[String(slug).trim().toUpperCase()] = String(e.name);
  }
  return cast_map;
}

function combine_weighted_vectors(user_vec, ai_vec, user_weight = 0.65, ai_weight = 0.35) {
  if (!user_vec || !ai_vec || user_vec.length !== ai_vec.length) return user_vec || ai_vec || null;
  const out = new Float32Array(user_vec.length);
  let sum_sq = 0;
  for (let i = 0; i < user_vec.length; i++) {
    const v = user_weight * user_vec[i] + ai_weight * ai_vec[i];
    out[i] = v;
    sum_sq += v * v;
  }
  const norm = Math.sqrt(sum_sq);
  if (norm === 0) return null;
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

function schedule_vector_backfill(story_id, entities) {
  if (!story_id || typeof window === "undefined") return;
  const model_key = embedder.get_model_key();
  const cast_map = build_cast_map(entities);
  // Owner-tagged candidates: memory keys are scoped per entity slot
  // (`AI:EVENT` vs `USER:EVENT`) so same-named memories never collide.
  const tag_owner = (list, owner) => list.map((c) => ({ ...c, owner }));
  const all_candidates = [
    ...tag_owner(extract_memory_candidates(entities.AI?.past || ""), "AI"),
    ...tag_owner(extract_memory_candidates(entities.USER?.past || ""), "USER"),
    ...tag_owner(extract_memory_candidates(entities.FRACTAL?.past || ""), "FRACTAL"),
  ];
  if (all_candidates.length === 0) return;

  Promise.resolve()
    .then(async () => {
      const cached = await load_story_vectors(story_id, model_key);
      // One-time migration: drop bare-key rows superseded by scoped ids.
      await prune_legacy_vectors(story_id, model_key);
      const hash_by_id = new Map(cached.filter((r) => r.vec_i8?.length > 0).map((r) => [r.memory_id, r.text_hash]));
      const stale = [];
      for (const c of all_candidates) {
        const clean = sanitize_for_embedding(c.text, cast_map);
        if (!clean) continue;
        const text_hash = fnv1a_hash(clean);
        const scoped_id = scope_memory_id(c.owner, c.key);
        if (hash_by_id.get(scoped_id) !== text_hash) {
          stale.push({ key: scoped_id, clean, text_hash });
        }
      }
      if (stale.length === 0) return;
      for (let i = 0; i < stale.length; i += 8) {
        const chunk = stale.slice(i, i + 8);
        const vecs = await embedder.embed(chunk.map((x) => x.clean));
        if (!vecs) return;
        const now = Date.now();
        await upsert_story_vectors(
          chunk.map((item, idx) => {
            const { vec_i8, scale } = quantize_int8(vecs[idx]);
            return { memory_id: item.key, story_id: coerce_numeric_key(story_id), model_key, text_hash: item.text_hash, scale, vec_i8, updated_at: now };
          }),
        );
      }
    })
    .catch(() => {});
}

let _cached_basis = null;
let _cached_basis_embedder = null;
const _turn_vector_cache = new Map();
const MAX_TURN_VECTOR_CACHE = 64;

function l2_normalize_mean(vecs) {
  if (!Array.isArray(vecs) || vecs.length === 0) return null;
  const len = vecs[0]?.length || 0;
  if (len === 0) return null;
  const out = new Float32Array(len);
  for (const v of vecs) {
    if (!v || v.length !== len) continue;
    for (let i = 0; i < len; i++) out[i] += v[i];
  }
  let sum_sq = 0;
  for (let i = 0; i < len; i++) {
    out[i] /= vecs.length;
    sum_sq += out[i] * out[i];
  }
  const norm = Math.sqrt(sum_sq);
  if (norm === 0) return null;
  for (let i = 0; i < len; i++) out[i] /= norm;
  return out;
}

async function get_or_build_sensory_basis() {
  if (!embedder.ready) return null;
  if (_cached_basis && _cached_basis_embedder === embedder) return _cached_basis;
  try {
    const inputs = [SENSORY_POLES.space.low, SENSORY_POLES.space.high, SENSORY_POLES.weight.low, SENSORY_POLES.weight.high, ...NEUTRAL_CALIBRATION_SAMPLES];
    const vecs = await embedder.embed(inputs);
    if (!vecs || vecs.length < inputs.length) return null;
    _cached_basis = build_sensory_basis({ space_lo: vecs[0], space_hi: vecs[1], weight_lo: vecs[2], weight_hi: vecs[3] }, vecs.slice(4));
    _cached_basis_embedder = embedder;
    return _cached_basis;
  } catch {
    return null;
  }
}

function get_cached_masked_vector(text, entities) {
  if (!text || typeof text !== "string") return null;
  const masked = mask_entity_names(text, entities).trim();
  if (!masked) return null;
  return _turn_vector_cache.get(fnv1a_hash(masked)) || null;
}

async function embed_masked_texts_cached(texts, entities) {
  if (!embedder.ready || !Array.isArray(texts) || texts.length === 0) return;
  const uncached_by_key = new Map();
  for (const text of texts) {
    if (!text || typeof text !== "string") continue;
    const masked = mask_entity_names(text, entities).trim();
    if (!masked) continue;
    const key = fnv1a_hash(masked);
    if (!_turn_vector_cache.has(key) && !uncached_by_key.has(key)) {
      uncached_by_key.set(key, masked);
    }
  }
  if (uncached_by_key.size === 0) return;

  const entries = [...uncached_by_key.entries()];
  for (let i = 0; i < entries.length; i += 16) {
    const chunk = entries.slice(i, i + 16);
    const vecs = await embedder.embed(chunk.map(([, masked]) => masked));
    if (!vecs) return;
    for (let j = 0; j < chunk.length; j++) {
      const vec = vecs[j];
      if (!vec) continue;
      if (_turn_vector_cache.size >= MAX_TURN_VECTOR_CACHE) {
        const oldest_key = _turn_vector_cache.keys().next().value;
        if (oldest_key !== undefined) _turn_vector_cache.delete(oldest_key);
      }
      _turn_vector_cache.set(chunk[j][0], vec);
    }
  }
}

async function compute_turn_physics(history, entities) {
  if (!embedder.ready) return null;
  const sensory_basis = await get_or_build_sensory_basis();
  if (!sensory_basis) return null;

  const rounds = pair_causal_rounds(history, 8);
  if (rounds.length === 0) return null;

  const future_text = [entities.FRACTAL?.future, entities.AI?.future].filter(Boolean).join(" ").trim();
  const world_text = [entities.FRACTAL?.eternal_physical, entities.FRACTAL?.present_physical].filter(Boolean).join(" ").trim();

  const texts_to_warm = [];
  for (const round of rounds) {
    if (round.user?.text) texts_to_warm.push(round.user.text);
    if (round.ai?.text) texts_to_warm.push(round.ai.text);
  }
  if (future_text) texts_to_warm.push(future_text);
  if (world_text) texts_to_warm.push(world_text);
  await embed_masked_texts_cached(texts_to_warm, entities);

  const round_vectors = [];
  for (const round of rounds) {
    const turn_vecs = [];
    if (round.user?.text) {
      const v = get_cached_masked_vector(round.user.text, entities);
      if (v) turn_vecs.push(v);
    }
    if (round.ai?.text) {
      const v = get_cached_masked_vector(round.ai.text, entities);
      if (v) turn_vecs.push(v);
    }
    const mean = l2_normalize_mean(turn_vecs);
    if (!mean) return null;
    round_vectors.push(mean);
  }

  const future_vector = future_text ? get_cached_masked_vector(future_text, entities) : null;
  const world_vector = world_text ? get_cached_masked_vector(world_text, entities) : null;

  return evaluate_round_physics({ rounds, round_vectors, sensory_basis, future_vector, world_vector, user_name: entities.USER?.name || "" });
}

async function hydrate_retrieval_context(story_id, entities, history) {
  const memory_vectors = new Map();
  let query_vector = null;
  if (story_id) {
    try {
      const cached = await load_story_vectors(story_id, embedder.get_model_key());
      for (const row of cached) {
        if (row?.memory_id && row?.vec_i8) {
          memory_vectors.set(row.memory_id, dequantize_int8(row.vec_i8, row.scale));
        }
      }
    } catch {
      // Ignore vector cache read errors; Tier 0 remains active.
    }
  }
  const cast_map = build_cast_map(entities);
  const rows = Array.isArray(history) ? history : [];
  let user_idx = -1;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i]?.role === "user" && typeof rows[i].text === "string" && rows[i].text.trim()) {
      user_idx = i;
      break;
    }
  }
  let ai_idx = -1;
  if (user_idx > 0) {
    for (let i = user_idx - 1; i >= 0; i--) {
      if (rows[i]?.role === "ai" && typeof rows[i].text === "string" && rows[i].text.trim()) {
        ai_idx = i;
        break;
      }
    }
  }

  if (user_idx !== -1 && ai_idx !== -1) {
    const user_clean = sanitize_for_embedding(rows[user_idx].text, cast_map);
    const ai_clean = sanitize_for_embedding(rows[ai_idx].text, cast_map);
    const [user_vec, ai_vec] = await Promise.all([
      user_clean ? embedder.embed_query(user_clean, 400) : Promise.resolve(null),
      ai_clean ? embedder.embed_query(ai_clean, 400) : Promise.resolve(null),
    ]);
    query_vector = user_vec && ai_vec ? combine_weighted_vectors(user_vec, ai_vec, 0.65, 0.35) : user_vec || ai_vec || null;
  } else {
    const raw_query = rows
      .slice(-3)
      .map((h) => h?.text || "")
      .filter(Boolean)
      .join(" ");
    const clean_query = sanitize_for_embedding(raw_query, cast_map);
    if (clean_query) {
      query_vector = await embedder.embed_query(clean_query, 400);
    }
  }
  schedule_vector_backfill(story_id, entities);
  return { memory_vectors, query_vector };
}

/**
 * Builds transient turn context: normalized quadrant copies (preserving
 * `dynamics_baseline` for gravity settling) plus reconstructed history.
 */
function build_turn_context(app_store, feed) {
  const user_quadrant = clone_entity_for_turn(session.active_user || app_store.selected_user);
  const ai_quadrant = clone_entity_for_turn(session.active_ai || app_store.selected_ai);
  const fractal_quadrant = clone_entity_for_turn(session.active_fractal || app_store.selected_fractal);
  const history = reconstruct_history_from_feed(feed, { user: user_quadrant, ai: ai_quadrant, fractal: fractal_quadrant });
  return { user_quadrant, ai_quadrant, fractal_quadrant, history };
}

/**
 * Commits a finished turn to persistence and the reactive feed.
 */
async function persist_turn_rows({ prose, think, ai_name, story_id, round, snapshots, telemetry = null }) {
  if (!prose || !story_id) return null;

  return await session.log_message(prose, "ai", ai_name, {
    turn_type: "AI_TURN",
    round,
    story_id,
    snapshots,
    meta: { think, ...(telemetry ? { telemetry } : {}) },
  });
}

// 3. Turn executors

/**
 * Executes a simulation turn against the active session and execution stores.
 *
 * @param {string} user_input
 * @param {{ signal?: AbortSignal, is_retry?: boolean, is_continue?: boolean, is_opening_turn?: boolean }} [_options={}]
 * @returns {Promise<object | null>}
 */
export async function run_turn(user_input, _options = {}) {
  const resubmitting = Boolean(_options.is_retry || _options.is_continue);
  const allow_empty = Boolean(resubmitting || _options.is_opening_turn);
  const trimmed_input = typeof user_input === "string" ? user_input.trim() : "";
  if (!allow_empty && !trimmed_input) return null;

  begin_turn_scope();

  const { user_quadrant, ai_quadrant, fractal_quadrant, history } = build_turn_context(app, session.feed || []);

  if (!_options.is_opening_turn && trimmed_input) {
    const last_entry = history[history.length - 1];
    if (!(last_entry && last_entry.role === "user" && last_entry.text === trimmed_input)) {
      history.push({ role: "user", text: trimmed_input, round: Number(session.round || 0) + (resubmitting ? 0 : 1) });
    }
  }

  const previous_round = Number(session.round || 0);
  if (!resubmitting) session.round = previous_round + 1;
  const turn_round = Number(session.round || 0);

  const message_node_id = `msg-${Date.now()}`;
  execution.start_stream(message_node_id, "ai");
  const stage_once = create_first_chunk_stager(ai_quadrant);

  try {
    const entities_for_turn = { AI: ai_quadrant, USER: user_quadrant, FRACTAL: fractal_quadrant };
    const [{ memory_vectors, query_vector }, physics_result] = await Promise.all([
      hydrate_retrieval_context(session.active_id, entities_for_turn, history),
      !_options.is_opening_turn ? compute_turn_physics(history, entities_for_turn).catch(() => null) : Promise.resolve(null),
    ]);

    const outcome = await run_round({
      transport: get_transport(),
      round: turn_round,
      entities: entities_for_turn,
      history,
      narrative_style: session.active_story?.narrative_style ?? null,
      query_vector,
      memory_vectors,
      physics_cue: physics_result?.cue || "",
      onChunk: (chunk) => {
        stage_once();
        execution.update_stream(chunk);
      },
      signal: _options.signal,
    });

    stage_once();

    const prose = outcome?.character_turn?.prose || "";
    const think = outcome?.character_turn?.think || "";

    const lawfulness = audit_turn_lawfulness({ prose, think, entities: entities_for_turn, history });
    const initial_telemetry = {
      physics: physics_result?.telemetry ?? null,
      physics_cue: physics_result?.cue || "",
      hygiene: outcome?.character_turn?.hygiene_telemetry ?? null,
      hygiene_cue: outcome?.character_turn?.hygiene_cue || "",
      lawfulness,
      image_beat: null,
    };

    const persisted_entry = await persist_turn_rows({
      prose,
      think,
      ai_name: ai_quadrant.name || "AI",
      story_id: session.active_id,
      round: turn_round,
      snapshots: { AI: ai_quadrant, USER: user_quadrant, FRACTAL: fractal_quadrant },
      telemetry: initial_telemetry,
    });

    const post_physics_promise =
      prose.trim() && !_options.signal?.aborted ?
        compute_turn_physics([...history, { role: "ai", text: prose, round: turn_round }], entities_for_turn).catch(() => null)
      : Promise.resolve(null);

    if (prose.trim() && !_options.signal?.aborted) {
      const entry_id = persisted_entry?.id;
      const last_beat_round = session.last_image_beat_round ?? -1;
      (async () => {
        try {
          const post_physics_result = await post_physics_promise;
          const resolved_image_beat = resolve_image_beat({
            telemetry: post_physics_result?.telemetry,
            ai_prose: prose,
            turn_round,
            last_image_beat_round: last_beat_round,
          });
          if (resolved_image_beat?.active) {
            session.last_image_beat_round = resolved_image_beat.next_image_beat_round;
            capture_story_image({ subject: resolved_image_beat.subject, kind: resolved_image_beat.tier, prompt: prose, background: true }).catch(() => {});
          }
          if (entry_id != null && typeof session.patch_entry_meta === "function") {
            await session.patch_entry_meta(entry_id, {
              telemetry: { ...(post_physics_result?.telemetry ? { physics: post_physics_result.telemetry } : {}), image_beat: resolved_image_beat ?? null },
            });
          }
        } catch {
          // Fail open on async telemetry/image-beat errors.
        }
      })();
    }

    await write_back_turn_state({
      ai: ai_quadrant,
      fractal: fractal_quadrant,
      user: user_quadrant,
      round: turn_round,
      outcome,
      post_physics_promise,
      options: _options,
    });

    Audio?.play?.("notification");

    return outcome;
  } catch (err) {
    session.round = previous_round;
    throw err;
  } finally {
    end_turn_scope();
    execution.end_stream();
  }
}

/**
 * Continues an existing message entry in place.
 *
 * @param {object} target_entry
 * @param {{ signal?: AbortSignal }} [_options={}]
 * @returns {Promise<object>}
 */
export async function continue_turn(target_entry, _options = {}) {
  if (!target_entry || !target_entry.id) {
    throw new Error("Target message entry required for continuation.");
  }

  begin_turn_scope();

  try {
    const feed = session.feed || [];
    const target_index_in_feed = feed.findIndex((e) => String(e.id) === String(target_entry.id));
    const prior_feed = target_index_in_feed >= 0 ? feed.slice(0, target_index_in_feed) : feed;
    const { user_quadrant, ai_quadrant, fractal_quadrant, history } = build_turn_context(app, prior_feed);

    let target_prose = target_entry.text || "";
    let target_think = target_entry.meta?.think || "";

    if (target_prose.includes("<think>") || target_prose.includes("<THINK>")) {
      const extracted = parse_think_block(target_prose);
      target_prose = extracted.prose;
      if (!target_think && extracted.think) {
        target_think = extracted.think;
      }
    }

    execution.start_stream(target_entry.id, "ai");
    const clean_target_prose = target_prose.trim();
    const { separator } = resolve_continuation_separator(clean_target_prose);
    if (clean_target_prose) {
      execution.update_stream(`${clean_target_prose}${separator}`);
    }

    const stage_once = create_first_chunk_stager(ai_quadrant);

    const emit_continuation = create_prefill_suppressing_writer({
      prose: clean_target_prose,
      think: target_think,
      strip_think: false,
      on_emit: (delta) => {
        stage_once();
        execution.update_stream(delta);
      },
    });

    const outcome = await continue_generation_step({
      transport: get_transport(),
      round: target_entry.round || session.round,
      entities: { AI: ai_quadrant, USER: user_quadrant, FRACTAL: fractal_quadrant },
      history,
      target_prose,
      target_think,
      narrative_style: session.active_story?.narrative_style ?? null,
      signal: _options.signal,
      onChunk: (chunk) => {
        emit_continuation(chunk);
      },
    });

    stage_once();

    const fused_prose = outcome?.prose || target_prose || "";
    const fused_think = outcome?.think || target_think;

    await session.edit_entry(target_entry.id, fused_prose, { think: fused_think });
    const entry = feed.find((e) => String(e.id) === String(target_entry.id));
    if (entry) {
      entry.meta = entry.meta || {};
      entry.meta.think = fused_think;
    }

    Audio?.play?.("notification");
    return outcome;
  } finally {
    end_turn_scope();
    execution.end_stream();
  }
}

/**
 * Writes back turn dynamics, confirms the round counter, persists entities,
 * and dispatches non-blocking Turn 3 Caretaker consolidation gated on
 * post-turn causal-round movement.
 */
async function write_back_turn_state({ ai, fractal, user, round, outcome, post_physics_promise = null, options = {} } = {}) {
  if (typeof round === "number") session.round = round;

  const save_promises = [];
  if (session.active_ai) save_promises.push(session.save_entity("character", session.active_ai));
  if (session.active_fractal) save_promises.push(session.save_entity("fractal", session.active_fractal));
  if (session.active_user) save_promises.push(session.save_entity("character", session.active_user));
  save_promises.push(session.save(session.round));

  await Promise.allSettled(save_promises);

  const prose = outcome?.character_turn?.prose || "";
  if (prose.trim() && !options.signal?.aborted) {
    Promise.resolve(post_physics_promise)
      .catch(() => null)
      .then((post_physics_result) => {
        if (options.signal?.aborted) return;
        const post_step_dist = post_physics_result?.telemetry?.step_dist ?? null;
        return dispatch_consolidation({ ai, user, fractal, round: Number(session.round ?? 0), step_dist: post_step_dist }, get_transport(), options.signal);
      })
      .catch((err) => {
        console.warn("[Chrono] Caretaker background execution error:", err);
      });
  }
}

/**
 * Runs Turn 3 Caretaker consolidation in the background and commits updated
 * quadrant brackets to active entity state and IndexedDB.
 */
async function dispatch_consolidation({ ai, user, fractal, history, round, step_dist = null } = {}, transport, signal = null) {
  if (signal?.aborted) return;
  const dispatched_story_id = session.active_id;

  // Novelty gate: skip Caretaker on near-zero-change filler rounds based on
  // completed post-turn round movement (fail-open when step_dist is null on Tier 0).
  if (typeof step_dist === "number" && step_dist < 0.045) {
    return;
  }

  const entities = { AI: ai ?? session.active_ai, USER: user ?? session.active_user, FRACTAL: fractal ?? session.active_fractal };
  const context_history =
    Array.isArray(history) ? history : reconstruct_history_from_feed(session.feed || [], { user: entities.USER, ai: entities.AI, fractal: entities.FRACTAL });
  const context_round = typeof round === "number" ? round : Number(session.round ?? 0);

  try {
    const target_entity_key = resolve_caretaker_target(session.back_shot_cursor ?? 0);
    const raw_caretaker_history = select_caretaker_history(context_history, { target: target_entity_key, current_round: context_round });
    const kept_context = new Set(raw_caretaker_history.filter((h) => h?.context_only).slice(-2));
    const kept_eligible = new Set(raw_caretaker_history.filter((h) => !h?.context_only).slice(-8));
    let used_history = raw_caretaker_history.filter((h) => kept_context.has(h) || kept_eligible.has(h));

    const eligible_in = (rows) => rows.filter((h) => !h.context_only && h.id != null).map((h) => h.id);
    let eligible_ids = eligible_in(used_history);
    if (eligible_ids.length === 0) {
      session.back_shot_cursor = (Number(session.back_shot_cursor) || 0) + 1;
      return;
    }

    let caretaker_outcome = await run_memory_consolidation_step({
      transport,
      round: context_round,
      entities,
      history: used_history,
      target_entity_key,
      signal,
    });

    if (!caretaker_outcome?.parse_succeeded && !signal?.aborted) {
      // Single shrink-retry (bug #6): an unparseable response on a long story
      // usually means truncation ate the format spec — retry once with the
      // context window plus only the newest eligible rows.
      const context_only = used_history.filter((h) => h?.context_only);
      const eligible_rows = used_history.filter((h) => !h?.context_only);
      const slim_history = [...context_only, ...eligible_rows.slice(-CONTEXT_BUDGET.CARETAKER_RETRY_ELIGIBLE_ROWS)];
      if (slim_history.length < used_history.length) {
        console.warn(`[Caretaker] Retrying ${target_entity_key} with slim history (${slim_history.length}/${used_history.length} rows).`);
        used_history = slim_history;
        eligible_ids = eligible_in(used_history);
        caretaker_outcome = await run_memory_consolidation_step({
          transport,
          round: context_round,
          entities,
          history: used_history,
          target_entity_key,
          signal,
        });
      }
    }

    if (!caretaker_outcome?.target) return;

    if (!caretaker_outcome.parse_succeeded) {
      console.warn(`[Caretaker] Caretaker response unparseable for ${caretaker_outcome.target} — advancing cursor to prevent slot starvation.`, {
        raw_length: caretaker_outcome.raw?.length || 0,
        raw_preview: caretaker_outcome.raw?.slice(0, 120) || "",
      });
      session.back_shot_cursor = (Number(session.back_shot_cursor) || 0) + 1;
      return;
    }

    if (dispatched_story_id != null && String(session.active_id) !== String(dispatched_story_id)) {
      return;
    }

    await session.mark_caretaken?.(eligible_ids, target_entity_key);

    const target_key = caretaker_outcome.target.toUpperCase();
    const target_entity =
      target_key === "USER" ? session.active_user
      : target_key === "FRACTAL" ? session.active_fractal
      : session.active_ai;

    if (!target_entity) return;

    let has_changes = false;
    const entry_round = Number(context_round ?? 0);
    const quadrant_updates = { eternal: [], present: [], future: [], past: [] };

    for (const key of TEMPORAL_KEYS) {
      const delta = caretaker_outcome.fields?.[key] || "";
      if (!delta) continue;
      let current = typeof target_entity[key] === "string" ? target_entity[key] : "";

      if (key === "past" && embedder.ready && session.active_id) {
        try {
          const cached = await load_story_vectors(session.active_id, embedder.get_model_key());
          const existing_vectors_map = new Map();
          for (const row of cached) {
            if (row?.memory_id && row?.vec_i8?.length > 0) {
              existing_vectors_map.set(row.memory_id, dequantize_int8(row.vec_i8, row.scale));
            }
          }
          if (existing_vectors_map.size > 0) {
            const cast_map = build_cast_map(entities);
            const existing_entries = parse_tagged_fields(current);
            const existing_keys = new Set(existing_entries.map((e) => e.key));
            const superseded_keys = new Set();

            const new_candidates = [];
            for (const candidate of extract_memory_candidates(delta)) {
              if (existing_keys.has(candidate.key.toUpperCase())) continue;
              const clean = sanitize_for_embedding(candidate.text, cast_map);
              if (!clean) continue;
              new_candidates.push({ candidate, clean });
            }

            if (new_candidates.length > 0) {
              const vecs = await embedder.embed(new_candidates.map((item) => item.clean));
              if (Array.isArray(vecs)) {
                const model_key = embedder.get_model_key();
                const story_id_num = coerce_numeric_key(session.active_id);
                const now = Date.now();
                const vectors_to_upsert = [];
                for (let idx = 0; idx < new_candidates.length; idx++) {
                  const vec = vecs[idx];
                  if (!vec) continue;
                  const { candidate, clean } = new_candidates[idx];
                  for (const old_key of find_superseded_memory_keys(vec, existing_vectors_map, target_key, 0.87, candidate.key)) {
                    superseded_keys.add(old_key.toUpperCase());
                  }
                  const scoped_id = scope_memory_id(target_key, candidate.key);
                  existing_vectors_map.set(scoped_id, vec);
                  const { vec_i8, scale } = quantize_int8(vec);
                  vectors_to_upsert.push({
                    memory_id: scoped_id,
                    story_id: story_id_num,
                    model_key,
                    text_hash: fnv1a_hash(clean),
                    scale,
                    vec_i8,
                    updated_at: now,
                  });
                }
                if (vectors_to_upsert.length > 0) {
                  await upsert_story_vectors(vectors_to_upsert);
                }
              }
            }

            if (superseded_keys.size > 0) {
              for (let i = existing_entries.length - 1; i >= 0; i--) {
                const entry = existing_entries[i];
                if (superseded_keys.has(entry.key)) {
                  current = `${current.slice(0, entry.start_index)}${current.slice(entry.end_index)}`;
                }
              }
              current = current.replace(/\s{2,}/g, " ").trim();
            }
          }
        } catch {
          // Skip supersede dedup silently on vector cache or embedder error.
        }
      }

      target_entity[key] = apply_tagged_field_deltas(current, delta);
      quadrant_updates[ENTITY_TAXONOMY[key].temporal_quadrant].push(delta);
      has_changes = true;
    }

    if (has_changes) {
      const entity_type = target_key === "FRACTAL" ? "fractal" : "character";
      await session.save_entity(entity_type, target_entity);

      if (session.active_id) {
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
              thought_process: caretaker_outcome._thought_process || "",
            },
          });
        } catch (card_err) {
          console.warn("[Chrono] Failed to emit caretaker telemetry card:", card_err);
        }
      }
    }

    session.back_shot_cursor = (Number(session.back_shot_cursor) || 0) + 1;
  } catch (caretaker_err) {
    console.warn(`[Caretaker] Caretaker execution warning: ${caretaker_err?.message || caretaker_err}`);
  }
}

// 4. Opening / closing beats

/**
 * Executes the Turn 0 Fractal prologue and opening AI character turn.
 *
 * @param {string} story_id
 * @param {{ signal?: AbortSignal | null }} [options={}]
 * @returns {Promise<any>}
 */
export async function generate_opening(story_id, { signal = null } = {}) {
  if (!story_id) return null;

  execution.set_loading(true);

  try {
    const user_quadrant = normalize_entity(session.active_user || app.selected_user || {});
    const fractal_quadrant = normalize_entity(session.active_fractal || app.selected_fractal || {});

    const live_transport = get_transport();
    const node_id = `prologue-${Date.now()}`;
    const fractal_name = fractal_quadrant?.name || "Fractal Entity";

    session.round = 0;
    session.turn_type = "SYSTEM_TURN";
    session.last_image_beat_round = 0;

    await session.log_message("", "fractal", fractal_name, {
      turn_type: "SYSTEM_TURN",
      story_id,
      meta: { id: node_id, round: 0, is_prologue: true },
      attachments: [],
    });

    const prologue_prompt = compile_prompt({
      core: "CHARACTER",
      round: 0,
      entities: { USER: user_quadrant, FRACTAL: fractal_quadrant },
      task_options: { narrative_style: session.active_story?.narrative_style ?? null },
    });

    const raw_prologue = await live_transport.stream(prologue_prompt, { role: "fractal", node_id, startWith: "<think>\n", signal });
    const { think: prologue_think, prose: prologue_body } = parse_think_block(raw_prologue);
    const prologue_text = prologue_body || raw_prologue || "".trim();

    await session.edit_entry(node_id, prologue_text, { think: prologue_think });

    const opening = await run_turn("", { is_opening_turn: true, signal });

    // Prologue image runs fire-and-forget after the opening turn so it never contends
    // with Turn 0 or shares the foreground turn's AbortSignal.
    if (!signal?.aborted) {
      capture_prologue_image(story_id, prologue_text).catch(() => {});
    }

    return opening;
  } catch (e) {
    console.error("Prologue Failed:", e);
    throw e;
  } finally {
    execution.set_loading(false);
    execution.end_stream();
    execution.complete();
  }
}

/**
 * Executes an Epilogue narrative beat for story conclusion.
 *
 * @param {string | number} story_id
 * @param {"CONCLUDED" | "COLLAPSED"} [conclusion_status="CONCLUDED"]
 * @returns {Promise<string | null>}
 */
export async function generate_closing(story_id, conclusion_status = "CONCLUDED") {
  if (execution.busy) return null;
  begin_turn_scope();
  const node_id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `msg-${Date.now()}`;
  const fractal_quadrant = normalize_entity(session.active_fractal || {});
  const ai_quadrant = normalize_entity(session.active_ai || {});
  const user_quadrant = normalize_entity(session.active_user || {});
  const fractal_name = fractal_quadrant?.name || "Fractal Entity";

  try {
    const prompt = compile_prompt({
      core: "CHARACTER",
      round: (Number(session.round) || 1) + 1,
      entities: { FRACTAL: fractal_quadrant, AI: ai_quadrant, USER: user_quadrant },
      task_options: { narrative_style: session.active_story?.narrative_style ?? null },
    });

    const response = await get_transport().stream(prompt, { role: "fractal", node_id, silent: true });

    const prose = (parse_think_block(response || "").prose || "").trim();

    if (prose && prose.trim()) {
      await session.log_message(prose, "fractal", fractal_name, {
        turn_type: "SYSTEM_TURN",
        story_id,
        meta: { id: node_id, is_epilogue: true, conclusion_status, story_status: conclusion_status },
      });
    }

    return prose;
  } finally {
    end_turn_scope();
    execution.unlock();
    execution.end_stream();
  }
}

/**
 * Drafts the user's next narrative action or dialogue (ghostwriting).
 * Thin runner wrapper around the Character core with inverted participants.
 *
 * @param {string} [input_text=""]
 * @param {{ transport?: object, signal?: AbortSignal | null, on_token?: ((chunk: string, is_full_replace: boolean) => void) | null, session?: object, app?: object, feed?: Array<any> }} [options={}]
 * @returns {Promise<string>}
 */
export async function generate_user_draft(
  input_text = "",
  { transport = get_transport(), signal = null, on_token = null, session: session_source = session, app: app_source = app, feed = session.feed } = {},
) {
  const user_quadrant = normalize_entity(session_source?.active_user || app_source?.selected_user || {});
  const ai_quadrant = normalize_entity(session_source?.active_ai || app_source?.selected_ai || {});
  const fractal_quadrant = normalize_entity(session_source?.active_fractal || app_source?.selected_fractal || {});

  const history = reconstruct_history_from_feed(feed || [], { user: user_quadrant, ai: ai_quadrant, fractal: fractal_quadrant });
  if (input_text && input_text.trim()) {
    history.push({ role: "user", text: input_text.trim() });
  }

  const emit_draft_prose = create_prefill_suppressing_writer({ on_emit: (delta, is_first) => on_token?.(delta, is_first) });

  const outcome = await run_generation_step({
    transport,
    round: Number(session_source?.round || 1),
    entities: { AI: user_quadrant, USER: ai_quadrant, FRACTAL: fractal_quadrant },
    history,
    skip_hygiene: true,
    signal,
    onChunk: (chunk) => {
      emit_draft_prose(chunk);
    },
  });

  return (outcome?.prose || "").trim();
}

/**
 * Dev-mode mock turn runner.
 * @param {string} role
 * @returns {Promise<void>}
 */
export async function run_mock(role) {
  if (execution.busy) return;
  execution.role = role;
  execution.start_generation(role);
  try {
    const node_id = `mock-${Date.now()}`;
    await get_transport().stream("", { role, node_id, is_mock: true });
  } finally {
    execution.complete();
  }
}

// 5. Session facade

/**
 * @typedef {Object} StorySelection
 * @property {any} ai
 * @property {any} user
 * @property {any} fractal
 * @property {string | null} [visual_style]
 * @property {string | null} [narrative_style]
 */

/**
 * @typedef {Object} AdvanceTurnOptions
 * @property {boolean} [is_retry]
 * @property {boolean} [is_continue]
 * @property {string} [role]
 */

export class ChronoEngine {
  /** @type {string | null} */
  error = $state(null);

  /**
   * Aborts the active generation cleanly via AbortController.
   * No escalation timer — the stream lock's finally unwinds execution state.
   */
  abort() {
    const controller = execution.stream.abort_controller;
    if (controller && !controller.signal.aborted) {
      execution.interrupt();
    }
  }

  /**
   * Runs `fn` under the stream lock with a fresh AbortController wired into `execution.stream`.
   * @param {(controller: AbortController) => Promise<any>} fn
   * @returns {Promise<any>}
   */
  async #with_stream_lock(fn) {
    execution.set_intent_active(true);
    execution.set_loading(true);
    const controller = new AbortController();
    execution.stream.abort_controller = controller;
    execution.stream.active = true;
    try {
      return await fn(controller);
    } finally {
      if (execution.stream.abort_controller === controller) {
        execution.stream.abort_controller = null;
      }
      execution.end_stream();
      execution.set_loading(false);
      execution.unlock();
      execution.set_intent_active(false);
    }
  }

  /**
   * Starts a new story session from storyboard selection and runs the prologue.
   * @param {StorySelection} selection
   */
  async start(selection) {
    this.error = null;
    if (execution.busy) return;

    await this.#with_stream_lock(async (controller) => {
      try {
        app.reset_story_title();
        const story_title = app.story_title || `The Journey of ${selection.ai.name} & ${selection.user.name} in ${selection.fractal.name}`;

        const story_id = await create_from_selection(
          {
            ai_id: selection.ai.id,
            user_id: selection.user.id,
            fractal_id: selection.fractal.id,
            visual_style: selection.visual_style,
            narrative_style: selection.narrative_style,
            fractal: selection.fractal,
            story_title,
          },
          { log_store: session, set_active: (id) => session.set_active(id) },
        );
        app.stories_version += 1;

        await session.sync(story_id);

        app.suppress_card_transitions = true;
        app.begin_story_pending = true;
        app.begin_flight_claimed = false;

        execution.start_generation("fractal");
        try {
          await generate_opening(story_id, { signal: controller.signal });
          console.info("[Chrono] Prologue generated and opening turn executed.");
        } catch (e) {
          console.error("[Chrono] Prologue Failed:", e);
          throw e;
        } finally {
          execution.complete();
          execution.end_stream();
        }

        if (app.begin_story_pending && !app.begin_flight_claimed) {
          if (app.view !== "storymode") app.set_view("storymode");
          app.begin_story_pending = false;
          app.suppress_card_transitions = false;
          app.begin_flight_claimed = false;
        }
      } catch (e) {
        console.error("[Chrono] Start Failed:", e);
        if (app.view !== "storymode") app.set_view("storymode");
        app.begin_story_pending = false;
        app.suppress_card_transitions = false;
        app.begin_flight_claimed = false;
        this.error = /** @type {Error} */ (e).message;
      }
    });
  }

  /**
   * Sends user input and advances the simulation turn.
   * Returns false when rejected so composer input is never lost.
   * @param {string} text
   * @returns {Promise<boolean>}
   */
  async send(text) {
    this.error = null;
    if (execution.busy || !text?.trim()) {
      return false;
    }
    const result = await this.advance_turn(text);
    return Boolean(result);
  }

  /**
   * Retries the last AI turn by rolling back session state and re-advancing.
   */
  async retry() {
    this.error = null;
    if (execution.busy || !session.active_id) return;
    try {
      await this.#with_stream_lock(async (controller) => {
        await regenerate_trailing_turns({ active_id: session.active_id, log_store: session });
        await this.#run_advance_turn(null, { is_retry: true }, controller);
      });
    } catch (e) {
      this.error = /** @type {Error} */ (e).message;
    }
  }

  /**
   * Continues the story without user input, or extends `target_id` in place.
   * @param {string | null} [target_id=null]
   */
  async continue(target_id = null) {
    this.error = null;
    if (execution.busy || !session.active_id) return;
    try {
      await this.#with_stream_lock(async (controller) => {
        if (!session.feed?.length) {
          await session.refresh_feed();
        }

        if (target_id) {
          const feed = session.feed || [];
          const target_entry = feed.find((e) => String(e.id) === String(target_id));
          if (target_entry) {
            await continue_turn(target_entry, { signal: controller.signal });
            return;
          }
        }

        await this.#run_advance_turn(null, { is_continue: true }, controller);
      });
    } catch (e) {
      this.error = /** @type {Error} */ (e).message;
    }
  }

  /**
   * Executes a single turn cycle with abort rollback. No orphan retry, no
   * aborted-row purge — a failed turn restores the round and records the
   * error, leaving feed rows untouched.
   * @param {string | null} input
   * @param {AdvanceTurnOptions} [options={}]
   */
  async advance_turn(input, options = {}) {
    this.error = null;
    if (execution.busy || !session.active_id) return;

    return this.#with_stream_lock((controller) => this.#run_advance_turn(input, options, controller));
  }

  async #run_advance_turn(input, options, controller) {
    const previous_round = Number(session.round || 0);
    let user_persisted = false;

    try {
      if (input) {
        try {
          await send_user_turn(input, { active_id: session.active_id, log_store: session });
          user_persisted = true;
        } catch (db_err) {
          console.error("[Chrono] Database write error during send:", db_err);
        }
      }

      execution.start_generation("system");
      execution.generating_entity = { type: "system", name: "Director", avatar: null, color: "var(--color-frozen)" };
      try {
        await run_turn(input || "", { signal: controller.signal, is_retry: options.is_retry, is_continue: options.is_continue });
      } catch (e) {
        if (is_abort_error(e, controller.signal)) {
          console.warn("[Chrono] Generation aborted by user.");
        } else {
          console.error("[Chrono] Generation Failed:", e);
        }
        throw e;
      } finally {
        execution.complete();
        execution.end_stream();
      }

      return true;
    } catch (err) {
      const error = /** @type {any} */ (err);
      if (is_abort_error(error, controller.signal)) {
        console.info("[Chrono] Generation interrupted cleanly.");
        session.round = previous_round;
        return user_persisted;
      }

      console.error("[Chrono] Time Fracture:", error);
      session.round = previous_round;

      this.error = error.message || "Unknown Time Fracture";
      session.add({ id: `err-${Date.now()}`, role: "system", text: `Simulation Error: ${error.message || "Unknown Time Fracture"}`, timestamp: Date.now() });
      return user_persisted;
    }
  }

  /**
   * Concludes the active story session, saves state, and clears active pointers.
   */
  async stop() {
    this.error = null;
    if (session.active_id) {
      await session.save();
    }
    await session.clear_active();
  }

  /**
   * Starts a new story session from the currently staged entities in interface store.
   * @returns {Promise<string | null>}
   */
  async begin_selected_story() {
    if (!app.selected_ai || !app.selected_user || !app.selected_fractal) {
      this.error = "Select all three cast roles (AI, User, Fractal) to begin.";
      return null;
    }
    await this.start({
      ai: app.selected_ai,
      user: app.selected_user,
      fractal: app.selected_fractal,
      visual_style: app.selected_visual_style,
      narrative_style: app.selected_narrative_style,
    });
    return session.active_id;
  }
}

export const chrono_engine = new ChronoEngine();
