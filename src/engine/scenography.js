/**
 * @file src/engine/scenography.js
 * Story-image orchestration (engine rank): visualizer refinement plus solo
 * and prologue image capture through `@media`'s pure `visual_engine`.
 * Lower layers stay LLM-free; all inference flows from here and `runner`.
 */

import { normalize_entity } from "@data";
import { VISUAL_STYLES } from "@definitions";
import { visual_engine } from "@media";
import { app, execution, session } from "@state";
import { unwrap_taxonomy_keys } from "@simulation";
import { resolve_style_entry } from "@utils";
import { run_image_prompt_step } from "./turns.js";
import { get_transport, is_abort_error } from "./transport.js";

/**
 * Refines a draft description or scene brief into a visual prompt via the
 * visualizer purpose core.
 *
 * @param {string} text
 * @param {string} [type="character"]
 * @param {object | null} [entity=null]
 * @param {string | null} [explicit_style=null] - story-level visual style key
 * @param {AbortSignal | null} [signal=null]
 * @param {{ is_draft?: boolean }} [options={}]
 * @returns {Promise<{ prompt: string, error?: string }>}
 */
export async function refine_image_prompt(text, type = "character", entity = null, explicit_style = null, signal = null, { is_draft = false } = {}) {
  if (!text || typeof text !== "string") {
    return { prompt: "" };
  }

  const trimmed_text = text.trim();
  const style_def = is_draft ? null : resolve_style_entry(explicit_style, VISUAL_STYLES);

  try {
    let image_prompt = trimmed_text;
    let target_type = type === "fractal" ? "fractal" : "character";
    let visualizer_entities = {};

    if (!is_draft) {
      const target_entity = entity || (type === "fractal" ? session.active_fractal : session.active_ai);
      const style_cues = style_def?.prompt ? unwrap_taxonomy_keys(style_def.prompt) : "";
      image_prompt = style_cues && !trimmed_text.includes(style_cues) ? `${trimmed_text} | Aesthetic Style: ${style_cues}` : trimmed_text;

      if (type === "story") {
        const active_names = [session.active_ai?.name, session.active_user?.name].filter(Boolean);
        const mentions_character = active_names.some((name) => trimmed_text.toLowerCase().includes(name.toLowerCase()));
        target_type = mentions_character ? "character" : "fractal";
      }

      const is_fractal_only = type === "fractal" || (target_entity?.type === "fractal" && type !== "story");
      visualizer_entities =
        is_fractal_only ? { AI: null, USER: null, FRACTAL: normalize_entity(target_entity || {}) }
        : type === "story" ?
          {
            AI: session.active_ai ? normalize_entity(session.active_ai) : null,
            USER: session.active_user ? normalize_entity(session.active_user) : null,
            FRACTAL: session.active_fractal ? normalize_entity(session.active_fractal) : normalize_entity(target_entity || {}),
          }
        : { AI: normalize_entity(target_entity || {}), USER: null, FRACTAL: session.active_fractal ? normalize_entity(session.active_fractal) : null };
    }

    const result = await run_image_prompt_step({
      transport: get_transport(),
      round: Number(session.round || 1),
      entities: visualizer_entities,
      image_prompt,
      target_type,
      signal,
    });

    const prompt = result.prompt || (type === "story" ? "" : trimmed_text);

    if (!prompt && type === "story") {
      return { prompt: "", error: "Visualizer returned empty prompt" };
    }

    return { prompt };
  } catch (error) {
    if (is_abort_error(error, signal)) throw error;
    return {
      prompt:
        is_draft ? trimmed_text
        : type === "story" ? ""
        : [style_def?.prompt ? unwrap_taxonomy_keys(style_def.prompt) : "", trimmed_text].filter(Boolean).join(", "),
      error: error?.message || String(error),
    };
  }
}

/**
 * Unified story-image capture helper across solo entities and trio scene shots.
 *
 * @param {Object} options
 * @param {"ai" | "user" | "fractal"} [options.subject="ai"]
 * @param {string} [options.prompt=""]
 * @param {string} [options.kind]
 * @returns {Promise<any>}
 */
async function resolve_story_image_prompt(envision_source, target_mode, entity, fallback_prompt, signal) {
  let refined_prompt = fallback_prompt;
  try {
    const story_style = session.active_story?.visual_style || null;
    const enhanced = await refine_image_prompt(envision_source, target_mode, entity, story_style, signal);
    if (enhanced?.prompt) refined_prompt = enhanced.prompt;
  } catch (envision_err) {
    if (is_abort_error(envision_err, signal)) throw envision_err;
    console.warn("[capture_story_image] Envision failed, falling back to draft prompt:", envision_err);
  }
  return refined_prompt || envision_source;
}

async function commit_story_image_result(story_id, placeholder_id, attach_idx, target_mode, refined_prompt, result) {
  // String comparison: active_id is stringified by session sync while the
  // captured id may be numeric — strict !== silently drops the commit and
  // strands the placeholder in its shimmer state forever.
  if (String(session.active_id) !== String(story_id) || !placeholder_id) return;
  if (result?.image_url) {
    await session.update_attachment(placeholder_id, attach_idx, {
      src: result.image_url,
      metadata: { mode: target_mode, ...result.metadata, prompt: refined_prompt },
    });
    return;
  }
  await session.update_attachment(placeholder_id, attach_idx, {
    src: null,
    metadata: { mode: target_mode, prompt: refined_prompt, failed: true, error: "Image generation returned no image" },
  });
}

function resolve_capture_target(subject, kind, target_entity) {
  const entity_map = {
    ai: session.active_ai || app.selected_ai,
    user: session.active_user || app.selected_user,
    fractal: session.active_fractal || app.selected_fractal,
  };
  const label_map = { ai: "AI", user: "User", fractal: "Fractal" };
  const turn_map = { ai: "AI_TURN", user: "USER_TURN", fractal: "SYSTEM_TURN" };

  const entity = target_entity || entity_map[subject];
  return {
    entity,
    role_label: entity?.name || label_map[subject] || subject,
    turn_type: turn_map[subject] || "AI_TURN",
    target_mode: kind || (subject === "fractal" ? "fractal" : "character"),
  };
}

async function handle_capture_error(error, { subject, story_id, placeholder_entry, attach_idx, target_mode, refined_prompt, prompt, signal }) {
  const aborted = is_abort_error(error, signal);
  if (!aborted) console.error(`[capture_story_image: ${subject}]`, error);
  if (String(session.active_id) === String(story_id) && placeholder_entry?.id) {
    await session.update_attachment(placeholder_entry.id, attach_idx, {
      src: null,
      metadata: {
        mode: target_mode,
        prompt: refined_prompt || prompt,
        failed: true,
        error: aborted ? "Interrupted by user." : error?.message || "Image generation failed",
      },
    });
  }
  if (aborted) {
    const abort_err = new Error("Image capture aborted by user.");
    abort_err.name = "AbortError";
    throw abort_err;
  }
  throw error;
}

export async function capture_story_image({ subject = "ai", prompt = "", kind = "" } = {}) {
  if (execution.busy) return null;

  const story_id = session.active_id;
  if (!story_id) return null;

  const { entity, role_label, turn_type, target_mode } = resolve_capture_target(subject, kind, null);
  let placeholder_entry = null;
  const attach_idx = 0;

  // Owns an AbortController so the user's Stop (interrupt) can cancel BOTH
  // legs below (the visualizer LLM refine leg + the diffusion dispatch).
  // Stored on the shared execution stream, which is what interrupt() aborts.
  const controller = new AbortController();
  const signal = controller.signal;
  let refined_prompt = prompt;

  try {
    execution.start_generation(subject);
    execution.generating_entity = {
      type: subject,
      name: role_label,
      avatar: entity?.profile_picture || entity?.avatar || null,
      color: entity?.signature_color || entity?.color || null,
    };
    execution.stream.abort_controller = controller;

    // Log the Shimmer placeholder BEFORE the slow visualizer LLM leg so both
    // prompt refinement and diffusion show a visible busy state.
    const envisioned_source = (prompt && prompt.trim()) || entity?.name || role_label;
    const requested_at = Date.now();
    placeholder_entry = await session.log_message("", subject, role_label, {
      turn_type,
      story_id,
      attachments: [{ src: null, metadata: { mode: target_mode, prompt: envisioned_source || prompt, requested_at } }],
    });

    refined_prompt = await resolve_story_image_prompt(envisioned_source, target_mode, entity, prompt, signal);

    // Update placeholder metadata once refinement settles so the Shimmer row
    // shows the refined prompt before diffusion starts.
    if (placeholder_entry?.id && refined_prompt && refined_prompt !== (envisioned_source || prompt)) {
      try {
        await session.update_attachment(placeholder_entry.id, attach_idx, { src: null, metadata: { mode: target_mode, prompt: refined_prompt, requested_at } });
      } catch {
        /* placeholder metadata sync is best-effort; diffusion still proceeds */
      }
    }

    const result = await visual_engine.generate(refined_prompt, { mode: target_mode, signal });
    await commit_story_image_result(story_id, placeholder_entry?.id, attach_idx, target_mode, refined_prompt, result);
    return result;
  } catch (error) {
    await handle_capture_error(error, { subject, story_id, placeholder_entry, attach_idx, target_mode, refined_prompt, prompt, signal });
  } finally {
    if (execution.stream.abort_controller === controller) {
      execution.stream.abort_controller = null;
    }
    execution.complete();
  }
}

/**
 * Prologue image leg for `generate_opening`: creates its own placeholder row,
 * refines the prologue prose, and dispatches diffusion. Fire-and-forget safe —
 * failures resolve to a failed placeholder, never a thrown turn failure.
 *
 * @param {string} story_id
 * @param {string} prologue_text
 * @returns {Promise<any>}
 */
export async function capture_prologue_image(story_id, prologue_text) {
  const signal = null;
  const prologue_image_id = `prologue-img-${Date.now()}`;
  const requested_at = Date.now();
  const fractal_name = session.active_fractal?.name || "Fractal Entity";

  await session.log_message("", "fractal", fractal_name, {
    turn_type: "SYSTEM_TURN",
    story_id,
    meta: { id: prologue_image_id, round: 0, is_prologue_image: true },
    attachments: [{ src: null, metadata: { mode: "story", requested_at } }],
  });

  try {
    const story_style = session.active_story?.visual_style || null;
    let refined = null;
    try {
      refined = await refine_image_prompt(prologue_text, "story", session.active_fractal, story_style, signal);
      if (!refined?.prompt?.trim() && !signal?.aborted) {
        console.warn("[Prologue Image] Visualizer came back empty, retrying once before fallback.");
        refined = await refine_image_prompt(prologue_text, "story", session.active_fractal, story_style, signal);
      }
    } catch (refine_err) {
      console.warn("[Prologue Image] Visualizer failed, falling back to draft prompt:", refine_err);
    }
    if (signal?.aborted) return null;
    // Draft fallback: raw prologue prose beats a failed row. Diffusion takes
    // free text, so only diffusion itself can still fail from here on.
    const final_prompt =
      refined?.prompt?.trim() ||
      String(prologue_text || "")
        .trim()
        .slice(0, 500) ||
      fractal_name;
    const img_result = await visual_engine.generate(final_prompt, { mode: "story", signal });
    if (img_result?.image_url && String(session.active_id) === String(story_id)) {
      await session.update_attachment(prologue_image_id, 0, {
        src: img_result.image_url,
        metadata: { ...img_result.metadata, prompt: final_prompt, mode: "story", requested_at },
      });
    } else if (!img_result?.image_url && String(session.active_id) === String(story_id)) {
      await session.update_attachment(prologue_image_id, 0, {
        src: null,
        metadata: { mode: "story", requested_at, failed: true, error: "Image generation returned no image" },
      });
    }
    return img_result;
  } catch (img_err) {
    console.warn("[Prologue Image Error]", img_err);
    if (String(session.active_id) === String(story_id)) {
      await session.update_attachment(prologue_image_id, 0, {
        src: null,
        metadata: { mode: "story", requested_at, failed: true, error: img_err?.message || "Prologue image generation failed" },
      });
    }
    return null;
  }
}
