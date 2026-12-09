/**
 * @file src/engine/lifecycle.js
 * Non-turn story lifecycle jobs: visual prompt refinement, profile structuring,
 * prologue/epilogue beats, entity birth, and user draft ghostwriting.
 */

import { IMAGE_POLICY, TIMING_MS } from "@config";
import { apply_profile_to_entity, create_entity, detect_card_format, entities, normalize_entity, parse_character_card, stories } from "@data";
import { VISUAL_STYLES } from "@definitions";
import { visual_engine } from "@media";
import { compile_prompt, fetch_image_prompt_parts, parse_think_block, reconstruct_history_from_feed } from "@simulation";
import { app, execution, session } from "@state";
import { merge_abort_signals } from "@utils";
import { run_generation_step, run_image_prompt_step, run_schema_extraction_step } from "./steps.js";
import { get_transport, is_abort_error } from "./transport.js";
import { run_turn } from "./turns.js";

/**
 * Refines a draft description or camera note into a visual prompt via the
 * visualizer purpose core.
 *
 * @param {string} text
 * @param {string} [type="character"]
 * @param {object | null} [entity=null]
 * @param {string | null} [explicit_style=null]
 * @param {AbortSignal | null} [signal=null]
 * @returns {Promise<{ prompt: string, negative_prompt: string }>}
 */
export async function refine_image_prompt(text, type = "character", entity = null, explicit_style = null, signal = null) {
  if (!text || typeof text !== "string") {
    return { prompt: "", negative_prompt: "" };
  }

  let style_key = "none";

  if (explicit_style && explicit_style !== "none" && explicit_style !== "default") {
    style_key = explicit_style;
  } else if (entity?.visual_style && entity.visual_style !== "none" && entity.visual_style !== "default") {
    style_key = entity.visual_style;
  } else if (session.active_fractal?.visual_style && session.active_fractal.visual_style !== "none" && session.active_fractal.visual_style !== "default") {
    style_key = session.active_fractal.visual_style;
  }

  const style_def = VISUAL_STYLES[style_key] ?? VISUAL_STYLES.none;

  try {
    const target_entity = entity || (type === "fractal" ? session.active_fractal : session.active_ai);
    const style_cues = style_def?.positive_prompt || "";
    const trimmed_text = text.trim();
    const camera_note = style_cues && !trimmed_text.includes(style_cues) ? `${trimmed_text} | Aesthetic Style: ${style_cues}` : trimmed_text;

    let subject_kind = "character";
    if (type === "fractal") {
      subject_kind = "place";
    } else if (type === "story_scene") {
      const active_names = [session.active_ai?.name, session.active_user?.name, entity?.name].filter(Boolean);
      const mentions_character = active_names.some((name) => trimmed_text.toLowerCase().includes(name.toLowerCase()));
      if (!mentions_character) {
        subject_kind = "place";
      }
    }

    const is_fractal_only = type === "fractal" || (target_entity?.type === "fractal" && type !== "story_scene");
    const visualizer_entities =
      is_fractal_only ? { AI: null, USER: null, FRACTAL: normalize_entity(target_entity || {}) }
      : type === "story_scene" ?
        {
          AI: session.active_ai ? normalize_entity(session.active_ai) : null,
          USER: session.active_user ? normalize_entity(session.active_user) : null,
          FRACTAL: normalize_entity(session.active_fractal || target_entity || {}),
        }
      : { AI: normalize_entity(target_entity || {}), USER: null, FRACTAL: normalize_entity(session.active_fractal || {}) };

    const timeout_controller = new AbortController();
    const effective_signal = merge_abort_signals(signal, timeout_controller.signal);
    const refine_timer = setTimeout(() => timeout_controller.abort(), TIMING_MS.CEILING);
    let result;
    try {
      result = await Promise.race([
        run_image_prompt_step({
          transport: get_transport(),
          round: Number(session.round || 1),
          entities: visualizer_entities,
          camera_note,
          subject_kind,
          signal: effective_signal,
        }),
        new Promise((_, reject) => {
          timeout_controller.signal.addEventListener("abort", () => reject(new Error("Visualizer prompt refinement timed out.")), { once: true });
        }),
      ]);
    } finally {
      clearTimeout(refine_timer);
    }

    const base_negative = style_def?.negative_prompt || "";
    const prompt = result.prompt || (type === "story_scene" ? "" : trimmed_text);
    const negative_prompt = [base_negative, result.negative_prompt].filter(Boolean).join(", ");

    if (!prompt && type === "story_scene") {
      console.warn("[refine_image_prompt] Visualizer returned empty prompt for story_scene:", {
        type,
        style_key,
        subject_kind,
        raw_preview: (result.raw || "").slice(0, 400),
      });
      return { prompt: "", negative_prompt, error: "Visualizer returned empty prompt" };
    }

    return { prompt, negative_prompt };
  } catch (err) {
    console.warn("[refine_image_prompt] Visualizer refinement failed:", {
      name: err?.name,
      message: err?.message || String(err),
      stack: err?.stack,
      type,
      style_key,
    });
    return { prompt: type === "story_scene" ? "" : text.trim(), negative_prompt: style_def?.negative_prompt || "", error: err?.message || String(err) };
  }
}

/**
 * Structures raw prose into 4-quadrant profile fields via the Caretaker core.
 *
 * @param {string} raw
 * @param {"character" | "fractal"} [type="character"]
 * @param {AbortSignal | null} [signal=null]
 * @returns {Promise<Record<string, any> | null>}
 */
export async function parse_entity_profile(raw, type = "character", signal = null) {
  const input_data = typeof raw === "string" ? raw : JSON.stringify(raw, null, 2);

  try {
    return await run_schema_extraction_step({ transport: get_transport(), input_data, type, signal });
  } catch (err) {
    console.warn("[parse_entity_profile] Structuring failed:", err);
    return null;
  }
}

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
      task_options: { turn_tempo: 3 },
    });

    const raw_prologue = await live_transport.stream(prologue_prompt, { role: "fractal", node_id, startWith: "<think>\n", signal });
    const { think: prologue_think, prose: prologue_body } = parse_think_block(raw_prologue);
    const prologue_text = (prologue_body || raw_prologue || "").trim();

    await session.edit_entry(node_id, prologue_text, { think: prologue_think });

    const prologue_image_id = `prologue-img-${Date.now()}`;
    const prologue_image_requested_at = Date.now();
    await session.log_message("", "fractal", fractal_name, {
      turn_type: "SYSTEM_TURN",
      story_id,
      meta: { id: prologue_image_id, round: 0, is_prologue_image: true },
      attachments: [{ src: null, metadata: { mode: "story_scene", requested_at: prologue_image_requested_at } }],
    });

    const { promise: prologue_image_gate, resolve: release_prologue_image } = Promise.withResolvers();

    (async () => {
      mark_generation_in_flight(prologue_image_id, 0);
      await prologue_image_gate;
      try {
        const story_style = session.active_fractal?.visual_style || null;
        const refined = await refine_image_prompt(prologue_text, "story_scene", session.active_fractal, story_style);
        const final_prompt = refined?.prompt?.trim() || "";
        if (!final_prompt) {
          throw new Error(refined?.error ? `Visualizer prompt refinement failed: ${refined.error}` : "Visualizer prompt refinement failed");
        }
        const img_result = await visual_engine.generate(final_prompt, { mode: "story_scene", negative_prompt: refined?.negative_prompt || "" });
        if (img_result?.image_url && session.active_id === story_id) {
          await session.update_attachment(prologue_image_id, 0, {
            src: img_result.image_url,
            metadata: { ...(img_result.metadata || {}), prompt: final_prompt, mode: "story_scene", requested_at: prologue_image_requested_at },
          });
        } else if (!img_result?.image_url && session.active_id === story_id) {
          await session.update_attachment(prologue_image_id, 0, {
            src: null,
            metadata: { mode: "story_scene", requested_at: prologue_image_requested_at, failed: true, error: "Image generation returned no image" },
          });
        }
      } catch (img_err) {
        console.warn("[Prologue Image Error]", img_err);
        if (session.active_id === story_id) {
          await session.update_attachment(prologue_image_id, 0, {
            src: null,
            metadata: {
              mode: "story_scene",
              requested_at: prologue_image_requested_at,
              failed: true,
              error: img_err?.message || "Prologue image generation failed",
            },
          });
        }
      } finally {
        clear_generation_in_flight(prologue_image_id, 0);
      }
    })().catch(() => {});

    try {
      return await run_turn("", { is_opening_turn: true, signal });
    } finally {
      release_prologue_image();
    }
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
    });

    const response = await get_transport().stream(prompt, { role: "fractal", node_id, silent: true });

    // Persist raw model output; detox happens at render time in parse_message().
    const raw_prose = parse_think_block(response || "").prose;

    if (raw_prose && raw_prose.trim()) {
      await session.log_message(raw_prose, "fractal", fractal_name, {
        turn_type: "SYSTEM_TURN",
        story_id,
        meta: { id: node_id, is_epilogue: true, conclusion_status, story_status: conclusion_status },
      });
    }

    execution.lock();
    return raw_prose;
  } finally {
    execution.end_stream();
  }
}

/**
 * Creates a character or fractal entity, optionally structures raw prose via
 * Caretaker, persists to IndexedDB, and triggers portrait generation.
 *
 * @param {"character" | "fractal"} type
 * @param {Record<string, any>} [draft={}]
 * @param {Record<string, any>} [options={}]
 * @returns {Promise<any>}
 */
export async function create_entity_with_profile(type, draft = {}, options = {}) {
  const entity_type = type === "fractal" ? "fractal" : "character";
  const name = String(draft?.name || "").trim();
  const raw_color = String(draft?.signature_color || "").trim();
  const summary = String(draft?.summary || "").trim();
  const scene_context = String(draft?.scene_context || "").trim();

  let entity = create_entity(entity_type, {
    ...(name ? { name } : {}),
    ...(summary ? { summary } : {}),
    ...(raw_color ? { signature_color: raw_color } : {}),
    eternal_physical: summary,
    eternal_non_physical: "",
    present_physical: summary,
    present_non_physical: "",
    future: "",
    past: "",
  });
  entity.dynamics_baseline = { ...entity.dynamics };
  entity.is_wanderer = false;

  if (options.run_sorter || (!draft?.eternal_physical && !draft?.present_physical && (name || summary))) {
    try {
      const synthesis_source = [
        `Entity Name: ${entity.name}`,
        summary ? `Core Concept: ${summary}` : "",
        raw_color ? `Signature Color: ${raw_color}` : "",
        scene_context ? `Scene Context & Atmosphere: ${scene_context}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const rich_profile = await parse_entity_profile(synthesis_source, entity_type);
      if (rich_profile && typeof rich_profile === "object") {
        entity = apply_profile_to_entity(entity, rich_profile);
      }
    } catch (error) {
      console.warn(`[Lifecycle] Genesis synthesis failed for "${name}":`, error?.message || error);
    }
  } else if (draft && typeof draft === "object") {
    entity = apply_profile_to_entity(entity, draft);
  }

  if (name) entity.name = name;
  // Backstop: the sorter must never wipe an explicitly provided summary.
  // Only fills when the profile step left it empty, so enriched sorter
  // output is never clobbered with the raw draft text.
  if (summary && !entity.summary) entity.summary = summary;
  if (raw_color) entity.signature_color = raw_color;

  const saved_entity = await entities.upsert(entity);

  const story_id = options.story_id ?? session.active_id ?? null;
  if (entity_type === "character" && story_id && story_id !== "debug") {
    try {
      const story = await stories.get(story_id);
      const existing_npcs = Array.isArray(story?.npc_ids) ? story.npc_ids : [];
      const updated_npcs = [...new Set([...existing_npcs, saved_entity.id])];
      if (updated_npcs.length !== existing_npcs.length) {
        await stories.update_cast(story_id, updated_npcs);
      }
    } catch (err) {
      console.warn(`[Lifecycle] Failed to register NPC on story ${story_id}:`, err?.message || err);
    }
  }

  if (options.generate_portrait !== false && entity_type === "character") {
    if (typeof visual_engine?.generate === "function" && typeof window !== "undefined") {
      try {
        const parts = fetch_image_prompt_parts(saved_entity);
        const portrait_prompt = saved_entity.modifiers?.prompt || parts.prompt || saved_entity.summary || saved_entity.name;
        const portrait_negative = saved_entity.modifiers?.negative_prompt || parts.negative_prompt || "";
        const portrait_promise = visual_engine
          .generate(portrait_prompt, { mode: "small_square", negative_prompt: portrait_negative })
          .then(async (image_result) => {
            if (image_result?.image_url && saved_entity.id) {
              await entities.update(saved_entity.id, { profile_picture: image_result.image_url });
              await session.update_entity?.("character", saved_entity.id, { profile_picture: image_result.image_url });
            }
          });
        if (portrait_promise && typeof portrait_promise.catch === "function") {
          portrait_promise.catch((error) => console.warn(`[Lifecycle] Portrait generation for "${name}" failed:`, error?.message || error));
        }
      } catch {
        /* portrait failure must never break genesis */
      }
    }
  }

  return saved_entity;
}

/**
 * Drafts the user's next narrative action or dialogue (ghostwriting).
 * Reuses the Character core with inverted participants (AI: user, USER: ai),
 * streaming prose incrementally once `</think>` closes.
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

  let full_accumulated = "";
  let emitted_len = 0;

  const outcome = await run_generation_step({
    transport,
    round: Number(session_source?.round || 1),
    entities: { AI: user_quadrant, USER: ai_quadrant, FRACTAL: fractal_quadrant },
    history,
    directors_note: "",
    signal,
    onChunk: (chunk) => {
      full_accumulated += chunk;
      if (typeof on_token !== "function") return;
      const close_match = /<\/think\s*>/i.exec(full_accumulated);
      if (!close_match) {
        const opened =
          /<think[\s>]/i.test(full_accumulated) || full_accumulated.trimStart() === "<" || /<t(?:h(?:i(?:n(?:k)?)?)?)?$/i.test(full_accumulated.trimEnd());
        if (opened) return;
        const cleaned = full_accumulated.trimStart();
        const delta = cleaned.slice(emitted_len);
        if (delta) {
          on_token(delta, emitted_len === 0);
          emitted_len = cleaned.length;
        }
        return;
      }
      const cleaned = full_accumulated.slice(close_match.index + close_match[0].length).trimStart();
      const delta = cleaned.slice(emitted_len);
      if (delta) {
        on_token(delta, emitted_len === 0);
        emitted_len = cleaned.length;
      }
    },
  });

  return (outcome?.prose || "").trim();
}

/**
 * Unified story-image capture helper across solo entities and group scene shots.
 *
 * @param {Object} options
 * @param {"ai" | "user" | "fractal" | "npc"} [options.subject="ai"]
 * @param {string} [options.prompt=""]
 * @param {string} [options.kind]
 * @param {any} [options.target_entity=null]
 * @param {boolean} [options.background=false]
 * @returns {Promise<any>}
 */
export async function capture_story_image({ subject = "ai", prompt = "", kind = "", target_entity = null, background = false } = {}) {
  if (execution.busy && !background) return null;

  const story_id = session.active_id;
  if (!story_id) return null;

  if (background) {
    if ((await sweep_stale_ghosts()) >= IMAGE_POLICY.MAX_PENDING_IMAGES) {
      return null;
    }
  }

  const entity_map = {
    ai: session.active_ai || app.selected_ai,
    user: session.active_user || app.selected_user,
    fractal: session.active_fractal || app.selected_fractal,
  };
  const label_map = { ai: "AI", user: "User", fractal: "Fractal", npc: "NPC" };
  const turn_map = { ai: "AI_TURN", user: "USER_TURN", fractal: "SYSTEM_TURN", npc: "AI_TURN" };

  const entity = target_entity || entity_map[subject];
  const role_label = entity?.name || label_map[subject] || subject;
  const turn_type = turn_map[subject] || "AI_TURN";
  const target_mode = kind || (subject === "fractal" ? "story_scene" : "story_character");

  let placeholder_entry = null;
  const attach_idx = 0;

  // Owns an AbortController so Interrupt/Unstick can cancel BOTH legs below
  // (the visualizer LLM refine + the diffusion dispatch). Stored on the shared
  // execution stream, which is what interrupt()/recover() abort.
  const controller = new AbortController();
  const signal = controller.signal;
  let owned_controller = false;
  let refined_prompt = prompt;

  try {
    if (!background) {
      execution.start_generation(subject);
      execution.generating_entity = {
        type: subject,
        name: role_label,
        avatar: entity?.profile_picture || entity?.avatar || null,
        color: entity?.signature_color || entity?.color || null,
      };
      execution.stream.abort_controller = controller;
      owned_controller = true;
    }

    // The context-menu picture items must hit BOTH the visualizer LLM and the
    // image engine. The menu passes no prompt for solo portraits, so fall back
    // to the entity name; <MAIN_CHARACTER> and <SCENARIO> supply full details.
    const envision_source = (prompt && prompt.trim()) || entity?.name || role_label;

    // Show the "image is generating" visual RIGHT AWAY, before the (slow)
    // visualizer LLM leg runs. The placeholder row renders a Shimmer while
    // src is null, so creating it first covers both the prompt-refinement
    // phase and the diffusion phase with a visible busy state.
    const requested_at = Date.now();
    placeholder_entry = await session.log_message("", subject, role_label, {
      turn_type,
      story_id,
      attachments: [{ src: null, metadata: { mode: target_mode, prompt: envision_source || prompt, requested_at } }],
    });
    if (placeholder_entry?.id) mark_generation_in_flight(placeholder_entry.id, attach_idx);

    let enhanced_negative = "";
    try {
      const story_style = session.active_fractal?.visual_style || null;
      const enhanced = await refine_image_prompt(envision_source, subject, entity, story_style, signal);
      if (enhanced?.prompt) refined_prompt = enhanced.prompt;
      if (enhanced?.negative_prompt) enhanced_negative = enhanced.negative_prompt;
    } catch (envision_err) {
      console.warn("[capture_story_image] Envision failed, falling back to draft prompt:", envision_err);
    }

    if (!refined_prompt) refined_prompt = envision_source;

    // Keep the placeholder metadata honest once the LLM leg settles, so the
    // Shimmer row already shows the refined prompt before diffusion starts.
    if (placeholder_entry?.id && refined_prompt && refined_prompt !== (envision_source || prompt)) {
      try {
        await session.update_attachment(placeholder_entry.id, attach_idx, { src: null, metadata: { mode: target_mode, prompt: refined_prompt, requested_at } });
      } catch {
        /* placeholder metadata sync is best-effort; diffusion still proceeds */
      }
    }

    const result = await visual_engine.generate(refined_prompt, { mode: target_mode, negative_prompt: enhanced_negative, signal });

    if (session.active_id === story_id && placeholder_entry?.id) {
      if (result?.image_url) {
        await session.update_attachment(placeholder_entry.id, attach_idx, {
          src: result.image_url,
          metadata: { mode: target_mode, ...(result.metadata || {}), prompt: refined_prompt },
        });
      } else {
        await session.update_attachment(placeholder_entry.id, attach_idx, {
          src: null,
          metadata: { mode: target_mode, prompt: refined_prompt, failed: true, error: "Image generation returned no image" },
        });
      }
    }
    return result;
  } catch (err) {
    const aborted = is_abort_error(err, signal);
    if (aborted) {
      console.warn(`[capture_story_image: ${subject}] Interrupted by user.`);
    } else {
      console.error(`[capture_story_image: ${subject}]`, err);
    }
    if (session.active_id === story_id && placeholder_entry?.id) {
      await session.update_attachment(placeholder_entry.id, attach_idx, {
        src: null,
        metadata: {
          mode: target_mode,
          prompt: refined_prompt || prompt,
          failed: true,
          error: aborted ? "Interrupted by user." : err?.message || "Image generation failed",
        },
      });
    }
    if (aborted) {
      const abort_err = new Error("Image capture aborted by user.");
      abort_err.name = "AbortError";
      throw abort_err;
    }
    throw err;
  } finally {
    if (placeholder_entry?.id) clear_generation_in_flight(placeholder_entry.id, attach_idx);
    if (owned_controller && execution.stream.abort_controller === controller) {
      execution.stream.abort_controller = null;
    }
    if (!background) {
      execution.complete();
    }
  }
}

const _in_flight_image_generations = new Set();

function mark_generation_in_flight(id, attachment_index = 0) {
  if (id == null) return;
  _in_flight_image_generations.add(`${id}:${attachment_index}`);
}

function clear_generation_in_flight(id, attachment_index = 0) {
  if (id == null) return;
  _in_flight_image_generations.delete(`${id}:${attachment_index}`);
}

/**
 * Clears in-flight attachment locks and resets the visual circuit breaker.
 */
export function reset_generation_in_flight() {
  _in_flight_image_generations.clear();
  visual_engine.reset();
}

/**
 * Sweeps stale unresolved image placeholders and returns the remaining active
 * pending ghost count in a single IndexedDB pass.
 * @returns {Promise<number>}
 */
export async function sweep_stale_ghosts() {
  try {
    const story_id = session.active_id;
    if (!story_id) return 0;

    const entries = await session.load_log(story_id);
    if (!entries) return 0;
    const now = Date.now();
    let pending_count = 0;

    for (const entry of entries) {
      const attachments = entry?.attachments || [];
      for (let attachment_index = 0; attachment_index < attachments.length; attachment_index++) {
        const attachment = attachments[attachment_index];
        if (!attachment || attachment.src != null) continue;

        if (_in_flight_image_generations.has(`${entry.id}:${attachment_index}`)) {
          pending_count++;
          continue;
        }

        const is_failed = attachment.metadata?.failed === true;
        const requested_at = Number(attachment.metadata?.requested_at) || entry.created_at || 0;
        const is_stale = now - requested_at > TIMING_MS.CEILING;
        const is_empty_text = !entry.text || !entry.text.trim();
        const is_prologue_image = entry.meta?.is_prologue_image === true;

        if (is_empty_text && (is_failed || is_stale)) {
          if (is_prologue_image) {
            if (!is_failed) {
              await session.update_attachment(entry.id, attachment_index, {
                src: null,
                metadata: { ...(attachment.metadata || {}), failed: true, error: "Prologue image timed out." },
              });
            }
          } else {
            await session.delete_entry(entry.id);
          }
        } else if (is_stale && !is_failed) {
          await session.update_attachment(entry.id, attachment_index, {
            src: null,
            metadata: { ...(attachment.metadata || {}), failed: true, error: "Image beat timed out before it could resolve." },
          });
        } else if (!is_failed) {
          pending_count++;
        }
      }
    }
    return pending_count;
  } catch {
    /* sweep must never throw into trigger execution */
    return 0;
  }
}

/**
 * Imports entities from native JSON, character card formats, or raw text descriptions.
 *
 * @param {string} raw_text
 * @param {Object} options
 * @param {boolean} [options.import_character=true]
 * @param {boolean} [options.import_fractal=false]
 * @param {string | null} [options.image_data=null]
 * @returns {Promise<{ character: any | null, fractal: any | null }>} the created entities (null per skipped target)
 */
export async function import_entities(raw_text, options = {}) {
  const { import_character = true, import_fractal = false, image_data = null } = options;
  if (!raw_text || !raw_text.trim()) {
    throw new Error("Please provide raw text to import.");
  }
  if (!import_character && !import_fractal) {
    throw new Error("Please select at least one target to import (Character or Fractal).");
  }

  let parsed = null;
  try {
    parsed = JSON.parse(raw_text);
  } catch {
    /* Prose falls through */
  }

  const format = parsed && typeof parsed === "object" ? detect_card_format(parsed) : "unknown";
  const is_structured = format !== "unknown";

  const targets = [];
  if (import_character) targets.push("character");
  if (import_fractal) targets.push("fractal");

  const created = { character: null, fractal: null };
  for (const type of targets) {
    if (is_structured) {
      if (format === "rpglitch") {
        const merged = { ...parsed };
        if (image_data) merged.profile_picture = image_data;
        created[type] = await create_entity_with_profile(type, merged, { run_sorter: false, generate_portrait: false });
      } else {
        const flat = parse_character_card(parsed);
        if (image_data) flat.profile_picture = image_data;
        created[type] = await create_entity_with_profile(type, flat, { generate_portrait: !image_data });
      }
    } else {
      const draft = { summary: raw_text };
      if (image_data) draft.profile_picture = image_data;
      created[type] = await create_entity_with_profile(type, draft, { run_sorter: true, generate_portrait: !image_data });
    }
  }

  await app.load_entities();
  return created;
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
