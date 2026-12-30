/**
 * @file src/engine/chrono.svelte.js
 * Unified turn chrono: session facade (start/send/retry/continue/stop) plus
 * stateful turn orchestration (execution, persistence) plus
 * opening/closing beats; vector retrieval in vectors.js, caretaker in caretaker.js.
 * Single re-entrancy guard, no orphan retry, no
 * escalation timer — the transport gate owns reliability.
 */

import { normalize_entity, create_from_selection, regenerate as regenerate_trailing_turns, send as send_user_turn } from "@data";
import { Audio } from "@media";
import { compile_prompt, parse_think_block, reconstruct_history_from_feed } from "@simulation";
import { app, execution, session } from "@state";
import { first_line_error } from "@utils";
import { continue_generation_step, create_prefill_suppressing_writer, resolve_continuation_separator, run_generation_step } from "./turns.js";
import { get_transport, is_abort_error } from "./transport.js";
import { capture_prologue_image } from "./scenography.js";
import { create_first_chunk_stager, compute_turn_physics, hydrate_retrieval_context } from "./vectors.js";
import { write_back_turn_state } from "./caretaker.js";

// 1. Single turn guard

let _turn_in_flight = false;

function begin_turn_scope() {
  if (_turn_in_flight) throw new Error("Simulation is locked or actively generating.");
  _turn_in_flight = true;
}

function end_turn_scope() {
  _turn_in_flight = false;
}

/** Mints a stream/feed node id: semantic prefix + timestamp (single-flight turns rule out same-ms reuse across turns). */
function mint_node_id(prefix) {
  return `${prefix}-${Date.now()}`;
}

/** Ends the turn scope and closes the stream, optionally releasing the execution lock. */
function close_turn_scope(release_lock = false) {
  end_turn_scope();
  if (release_lock) execution.unlock();
  execution.end_stream();
}

// 2. Turn context + persistence helpers

/**
 * Builds transient turn context: normalized quadrant copies plus reconstructed history.
 */
function build_turn_context(app_store, feed) {
  const user_quadrant = normalize_entity(session.active_user || app_store.selected_user || {});
  const ai_quadrant = normalize_entity(session.active_ai || app_store.selected_ai || {});
  const fractal_quadrant = normalize_entity(session.active_fractal || app_store.selected_fractal || {});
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

function schedule_post_turn_physics_patch(entry_id, history, prose, turn_round, entities_for_turn, signal) {
  if (!prose.trim() || signal?.aborted) return;
  const post_physics_promise = compute_turn_physics([...history, { role: "ai", text: prose, round: turn_round }], entities_for_turn, "ai").catch(() => null);
  (async () => {
    try {
      const post_physics_result = await post_physics_promise;
      if (entry_id != null && post_physics_result?.telemetry && typeof session.patch_entry_meta === "function") {
        await session.patch_entry_meta(entry_id, { telemetry: { post_physics: post_physics_result.telemetry } });
      }
    } catch {
      // Fail open on async telemetry patch errors.
    }
  })();
}

async function persist_aborted_turn_partial({
  streamed_raw,
  stage_once,
  ai_quadrant,
  user_quadrant,
  fractal_quadrant,
  turn_round,
  entities_for_turn,
  physics_result,
}) {
  const partial = parse_think_block(streamed_raw);
  const partial_prose = partial?.prose?.trim() || "";
  if (!partial_prose) return null;
  const partial_think = partial?.think || "";
  stage_once();
  await persist_turn_rows({
    prose: partial_prose,
    think: partial_think,
    ai_name: ai_quadrant.name || "AI",
    story_id: session.active_id,
    round: turn_round,
    snapshots: entities_for_turn || { AI: ai_quadrant, USER: user_quadrant, FRACTAL: fractal_quadrant },
    telemetry: { physics: physics_result?.telemetry ?? null, physics_cue: physics_result?.cue || "" },
  });
  return { aborted: true, character_turn: { prose: partial_prose, think: partial_think } };
}

async function finalize_turn_outcome({ character_turn, physics_result, history, turn_round, entities_for_turn, options, stage_once }) {
  const outcome = { character_turn };
  stage_once();

  const prose = character_turn?.prose || "";
  const think = character_turn?.think || "";
  const initial_telemetry = { physics: physics_result?.telemetry ?? null, physics_cue: physics_result?.cue || "" };

  const persisted_entry = await persist_turn_rows({
    prose,
    think,
    ai_name: entities_for_turn.AI.name || "AI",
    story_id: session.active_id,
    round: turn_round,
    snapshots: entities_for_turn,
    telemetry: initial_telemetry,
  });

  schedule_post_turn_physics_patch(persisted_entry?.id, history, prose, turn_round, entities_for_turn, options.signal);

  await write_back_turn_state({
    ai: entities_for_turn.AI,
    fractal: entities_for_turn.FRACTAL,
    user: entities_for_turn.USER,
    round: turn_round,
    outcome,
    options,
  });

  Audio?.play?.("notification");
  return outcome;
}

/**
 * Executes a simulation turn against the active session and execution stores.
 *
 * @param {string} user_input
 * @param {{ signal?: AbortSignal, is_retry?: boolean, is_continue?: boolean, is_opening_turn?: boolean }} [_options={}]
 * @returns {Promise<object | null>}
 */
async function run_turn(user_input, _options = {}) {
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

  const message_node_id = mint_node_id("msg");
  execution.start_stream(message_node_id, "ai");
  const stage_once = create_first_chunk_stager(ai_quadrant);
  let streamed_raw = "";
  let entities_for_turn = null;
  let physics_result = null;

  try {
    entities_for_turn = { AI: ai_quadrant, USER: user_quadrant, FRACTAL: fractal_quadrant };
    const [{ memory_vectors, query_vector }, computed_physics] = await Promise.all([
      hydrate_retrieval_context(session.active_id, entities_for_turn, history),
      !_options.is_opening_turn ? compute_turn_physics(history, entities_for_turn, "user").catch(() => null) : Promise.resolve(null),
    ]);
    physics_result = computed_physics;

    const character_turn = await run_generation_step({
      transport: get_transport(),
      round: turn_round,
      entities: entities_for_turn,
      history,
      narrative_style: session.active_story?.narrative_style ?? null,
      query_vector,
      memory_vectors,
      physics_cue: physics_result?.cue || "",
      onChunk: (chunk) => {
        streamed_raw += chunk;
        stage_once();
        execution.update_stream(chunk);
      },
      signal: _options.signal,
    });

    return await finalize_turn_outcome({ character_turn, physics_result, history, turn_round, entities_for_turn, options: _options, stage_once });
  } catch (error) {
    if (is_abort_error(error, _options.signal)) {
      const aborted = await persist_aborted_turn_partial({
        streamed_raw,
        stage_once,
        ai_quadrant,
        user_quadrant,
        fractal_quadrant,
        turn_round,
        entities_for_turn,
        physics_result,
      });
      if (aborted) return aborted;
    }
    session.round = previous_round;
    throw error;
  } finally {
    close_turn_scope();
  }
}

/**
 * Continues an existing message entry in place.
 *
 * @param {object} target_entry
 * @param {{ signal?: AbortSignal }} [_options={}]
 * @returns {Promise<object>}
 */
async function continue_turn(target_entry, _options = {}) {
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

    let emitted_partial = "";
    const emit_continuation = create_prefill_suppressing_writer({
      prose: clean_target_prose,
      think: target_think,
      strip_think: false,
      on_emit: (delta) => {
        emitted_partial += delta;
        stage_once();
        execution.update_stream(delta);
      },
    });

    let outcome;
    try {
      outcome = await continue_generation_step({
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
    } catch (error) {
      if (is_abort_error(error, _options.signal) && emitted_partial.trim()) {
        const partial_prose = `${clean_target_prose}${clean_target_prose ? separator : ""}${emitted_partial}`.trim();
        await session.edit_entry(target_entry.id, partial_prose, { think: target_think });
        return { aborted: true, prose: partial_prose, think: target_think };
      }
      throw error;
    }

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
    close_turn_scope();
  }
}

// 4. Opening / closing beats

/**
 * Streams one fractal beat (prologue or epilogue) and splits think from prose.
 * @param {string} prompt
 * @param {{ node_id: string, signal?: AbortSignal | null, start_with?: string | null, silent?: boolean }} [options]
 * @returns {Promise<{ raw: string, think: string, prose: string } >}
 */
async function stream_fractal_beat(prompt, { node_id, signal = null, start_with = null, silent = false, onChunk = null } = {}) {
  const stream_options = { role: "fractal", node_id };
  if (signal) stream_options.signal = signal;
  if (start_with) stream_options.startWith = start_with;
  if (silent) stream_options.silent = true;
  if (onChunk) stream_options.onChunk = onChunk;
  const raw = await get_transport().stream(prompt, stream_options);
  const { think, prose } = parse_think_block(raw || "");
  return { raw: raw || "", think, prose };
}

async function resolve_opening_prologue({ node_id, ai_quadrant, user_quadrant, fractal_quadrant, signal }) {
  // Optional user-written opening text overrides the fractal leg verbatim
  // (one-shot: consumed here so a later begin never replays it).
  const user_opening = String(app.prologue || "").trim();
  if (user_opening) {
    app.prologue = "";
    const parsed = parse_think_block(user_opening);
    return { prose: parsed.prose, think: parsed.think };
  }

  const prologue_prompt = compile_prompt({
    core: "CHARACTER",
    round: 0,
    entities: { AI: ai_quadrant, USER: user_quadrant, FRACTAL: fractal_quadrant },
    task_options: { narrative_style: session.active_story?.narrative_style ?? null, pov: "third" },
  });
  let streamed_prologue = "";
  try {
    const {
      raw: raw_prologue,
      think,
      prose: prologue_body,
    } = await stream_fractal_beat(prologue_prompt, {
      node_id,
      signal,
      start_with: "<think>\n",
      onChunk: (chunk) => {
        streamed_prologue += chunk;
      },
    });
    return { prose: prologue_body || raw_prologue || "", think };
  } catch (error) {
    if (!is_abort_error(error, signal)) throw error;
    const partial = parse_think_block(streamed_prologue);
    const partial_prose = partial?.prose?.trim() || "";
    if (partial_prose) {
      await session.edit_entry(node_id, partial_prose, { think: partial?.think || "" });
      return null;
    }
    await session.delete_entry(node_id).catch(() => {});
    throw error;
  }
}

/**
 * Executes the Turn 0 Fractal prologue and opening AI character turn.
 *
 * @param {string} story_id
 * @param {{ signal?: AbortSignal | null }} [options={}]
 * @returns {Promise<any>}
 */
async function generate_opening(story_id, { signal = null } = {}) {
  if (!story_id) return null;

  execution.loading = true;

  try {
    const ai_quadrant = normalize_entity(session.active_ai || app.selected_ai || {});
    const user_quadrant = normalize_entity(session.active_user || app.selected_user || {});
    const fractal_quadrant = normalize_entity(session.active_fractal || app.selected_fractal || {});

    const node_id = mint_node_id("prologue");
    const fractal_name = fractal_quadrant?.name || "Fractal Entity";

    session.round = 0;

    await session.log_message("", "fractal", fractal_name, {
      turn_type: "SYSTEM_TURN",
      story_id,
      meta: { id: node_id, round: 0, is_prologue: true },
      attachments: [],
    });

    const prologue = await resolve_opening_prologue({ node_id, ai_quadrant, user_quadrant, fractal_quadrant, signal });
    if (!prologue) return null;

    await session.edit_entry(node_id, prologue.prose, { think: prologue.think });

    const opening = await run_turn("", { is_opening_turn: true, signal });

    // Prologue image runs fire-and-forget after the opening turn so it never contends
    // with Turn 0 or shares the foreground turn's AbortSignal. The brief
    // combines the fractal opening text with the AI opening prose so the
    // visualizer can stage the actual first scene, not just the static brief.
    if (!signal?.aborted) {
      const opening_prose = typeof opening?.character_turn?.prose === "string" ? opening.character_turn.prose.trim() : "";
      const image_brief = [String(prologue.prose || "").trim(), opening_prose].filter(Boolean).join("\n").slice(0, 1600);
      capture_prologue_image(story_id, image_brief).catch(() => {});
    }

    return opening;
  } catch (e) {
    console.error("Prologue Failed:", e);
    throw e;
  } finally {
    execution.loading = false;
    execution.finish_generation();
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
  const node_id = mint_node_id("msg");
  const fractal_quadrant = normalize_entity(session.active_fractal || {});
  const ai_quadrant = normalize_entity(session.active_ai || {});
  const user_quadrant = normalize_entity(session.active_user || {});
  const fractal_name = fractal_quadrant?.name || "Fractal Entity";

  try {
    const prompt = compile_prompt({
      core: "CHARACTER",
      round: (Number(session.round) || 1) + 1,
      entities: { FRACTAL: fractal_quadrant, AI: ai_quadrant, USER: user_quadrant },
      task_options: { narrative_style: session.active_story?.narrative_style ?? null, pov: "third" },
    });

    const { prose: beat_prose } = await stream_fractal_beat(prompt, { node_id, silent: true });
    const prose = (beat_prose || "").trim();

    if (prose && prose.trim()) {
      await session.log_message(prose, "fractal", fractal_name, {
        turn_type: "SYSTEM_TURN",
        story_id,
        meta: { id: node_id, is_epilogue: true, conclusion_status, story_status: conclusion_status },
      });
    }

    return prose;
  } finally {
    close_turn_scope(true);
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
    narrative_style: session_source?.active_story?.narrative_style ?? null,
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
    const node_id = mint_node_id("mock");
    await get_transport().stream("", { role, node_id, is_mock: true });
  } finally {
    execution.complete();
  }
}

/**
 * Dev-mode AI-vs-AI auto-play: generates each user-persona turn with the
 * exact CHARACTER pipeline used for the AI character (role-flipped history,
 * swapped AI/USER entity slots, same retrieval + physics pre-turn helpers),
 * then sends it through the normal send path so persistence, caretaker
 * consolidation, and telemetry treat it as an ordinary user turn.
 */
let ai_vs_ai_active = false;
let ai_vs_ai_controller = null;

export function is_ai_vs_ai_active() {
  return ai_vs_ai_active;
}

async function generate_user_persona_turn(controller) {
  const { user_quadrant, ai_quadrant, fractal_quadrant, history } = build_turn_context(app, session.feed || []);
  const entities_for_turn = { AI: user_quadrant, USER: ai_quadrant, FRACTAL: fractal_quadrant };
  const flipped_history = history.map((entry) => ({
    ...entry,
    role:
      entry.role === "ai" ? "user"
      : entry.role === "user" ? "ai"
      : entry.role,
  }));
  const turn_round = Number(session.round || 0) + 1;
  const [{ memory_vectors, query_vector }, physics_result] = await Promise.all([
    hydrate_retrieval_context(session.active_id, entities_for_turn, flipped_history),
    compute_turn_physics(flipped_history, entities_for_turn, "user").catch(() => null),
  ]);
  execution.start_generation("user");
  execution.start_stream(mint_node_id("msg"), "user");
  execution.stream.abort_controller = controller;
  try {
    const character_turn = await run_generation_step({
      transport: get_transport(),
      round: turn_round,
      entities: entities_for_turn,
      history: flipped_history,
      narrative_style: session.active_story?.narrative_style ?? null,
      query_vector,
      memory_vectors,
      physics_cue: physics_result?.cue || "",
      onChunk: (chunk) => execution.update_stream(chunk),
      signal: controller.signal,
    });
    return character_turn?.prose || "";
  } finally {
    execution.stream.abort_controller = null;
    execution.finish_generation();
  }
}

export async function toggle_ai_vs_ai() {
  if (ai_vs_ai_active) {
    ai_vs_ai_active = false;
    try {
      ai_vs_ai_controller?.abort();
    } catch {
      // Controller already settled.
    }
    return;
  }
  if (!session.active_id || execution.busy) return;
  ai_vs_ai_active = true;
  const stop_ai_vs_ai_on_interrupt = () => {
    ai_vs_ai_active = false;
  };
  execution.add_interrupt_listener(stop_ai_vs_ai_on_interrupt);
  try {
    while (ai_vs_ai_active) {
      const controller = new AbortController();
      ai_vs_ai_controller = controller;
      let prose = "";
      try {
        prose = await generate_user_persona_turn(controller);
      } catch (error) {
        if (controller.signal.aborted) break;
        throw error;
      }
      if (!ai_vs_ai_active || controller.signal.aborted) break;
      if (!prose.trim()) {
        console.warn("[Chrono] AI vs AI stopped: user persona returned empty prose.");
        break;
      }
      const accepted = await chrono_engine.send(prose.trim());
      if (!accepted) break;
      if (!ai_vs_ai_active || controller.signal.aborted) break;
    }
  } catch (error) {
    console.error("[Chrono] AI vs AI loop failed:", error);
  } finally {
    execution.remove_interrupt_listener(stop_ai_vs_ai_on_interrupt);
    ai_vs_ai_active = false;
    ai_vs_ai_controller = null;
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

/**
 * True when a turn cannot start: a generation is already in flight,
 * or no story session is active.
 * @returns {boolean}
 */
function turn_blocked() {
  return execution.busy || !session.active_id;
}

class ChronoEngine {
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
    execution.intent_active = true;
    execution.loading = true;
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
      execution.loading = false;
      execution.unlock();
      execution.intent_active = false;
    }
  }

  /**
   * Starts a new story session from storyboard selection and runs the prologue.
   * @param {StorySelection} selection
   */
  async start(selection) {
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
        } catch (e) {
          console.error("[Chrono] Prologue Failed:", e);
          throw e;
        } finally {
          execution.finish_generation();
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
    if (turn_blocked()) return;
    try {
      await this.#with_stream_lock(async (controller) => {
        await regenerate_trailing_turns({ active_id: session.active_id, log_store: session });
        await this.#run_advance_turn(null, { is_retry: true }, controller);
      });
    } catch (e) {
      console.error("[Chrono] Retry Failed:", e);
    }
  }

  /**
   * Continues the story without user input, or extends `target_id` in place.
   * @param {string | null} [target_id=null]
   */
  async continue(target_id = null) {
    if (turn_blocked()) return;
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
      console.error("[Chrono] Continue Failed:", e);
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
    if (turn_blocked()) return;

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

      const ai = session.active_ai;
      execution.start_generation("ai");
      execution.generating_entity = { type: "ai", name: ai?.name || "AI", avatar: ai?.profile_picture || null, color: ai?.signature_color || null };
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
        execution.finish_generation();
      }

      return true;
    } catch (error) {
      if (is_abort_error(error, controller.signal)) {
        session.round = previous_round;
        return user_persisted;
      }

      console.error("[Chrono] Time Fracture:", error);
      session.round = previous_round;

      session.add({
        id: `error-${Date.now()}`,
        role: "system",
        text: `Simulation Error: ${first_line_error(error, "Unknown Time Fracture")}`,
        timestamp: Date.now(),
      });
      return user_persisted;
    }
  }

  /**
   * Concludes the active story session, saves state, and clears active pointers.
   */
  async stop() {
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
