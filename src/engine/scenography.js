/**
 * @file src/engine/scenography.js
 * Story-image orchestration (engine rank): visualizer refinement plus solo
 * and prologue image capture through `@media`'s pure `visual_engine`.
 * Lower layers stay LLM-free; all inference flows from here and `runner`.
 */

import { TIMING_MS } from "@config";
import { normalize_entity } from "@data";
import { VISUAL_STYLES } from "@definitions";
import { visual_engine } from "@media";
import { app, execution, session } from "@state";
import { merge_abort_signals, resolve_style_entry } from "@utils";
import { run_image_prompt_step } from "./turns.js";
import { get_transport, is_abort_error } from "./transport.js";

function merge_negative_terms(...parts) {
  const seen = new Set();
  const terms = [];
  for (const part of parts) {
    if (typeof part !== "string" || !part.trim()) continue;
    for (const raw of part.split(",")) {
      const term = raw.trim();
      const key = term.toLowerCase();
      if (!term || seen.has(key)) continue;
      seen.add(key);
      terms.push(term);
    }
  }
  return terms.join(", ");
}

/**
 * Refines a draft description or scene brief into a visual prompt via the
 * visualizer purpose core.
 *
 * @param {string} text
 * @param {string} [type="character"]
 * @param {object | null} [entity=null]
 * @param {string | null} [explicit_style=null] - story-level visual style key
 * @param {AbortSignal | null} [signal=null]
 * @param {{ is_draft?: boolean, negative_prompt?: string }} [options={}]
 * @returns {Promise<{ prompt: string, negative_prompt: string }>}
 */
export async function refine_image_prompt(
  text,
  type = "character",
  entity = null,
  explicit_style = null,
  signal = null,
  { is_draft = false, negative_prompt = "" } = {},
) {
  if (!text || typeof text !== "string") {
    return { prompt: "", negative_prompt: "" };
  }

  const trimmed_text = text.trim();
  const trimmed_negative = typeof negative_prompt === "string" ? negative_prompt.trim() : "";
  const style_def = is_draft ? null : resolve_style_entry(explicit_style, VISUAL_STYLES);
  const default_negative = VISUAL_STYLES.default?.negative_prompt?.trim() || "";
  const style_negative = style_def?.id && style_def.id !== "default" ? style_def.negative_prompt?.trim() || "" : "";
  const base_negative = is_draft ? trimmed_negative : merge_negative_terms(default_negative, style_negative, trimmed_negative);

  try {
    let image_prompt = trimmed_text;
    let target_type = type === "fractal" ? "fractal" : "character";
    let visualizer_entities = {};

    if (!is_draft) {
      const target_entity = entity || (type === "fractal" ? session.active_fractal : session.active_ai);
      const style_cues = style_def?.prompt || "";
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
          image_prompt,
          image_negative_prompt: base_negative,
          target_type,
          signal: effective_signal,
        }),
        new Promise((_, reject) => {
          timeout_controller.signal.addEventListener("abort", () => reject(new Error("Visualizer prompt refinement timed out.")), { once: true });
        }),
      ]);
    } finally {
      clearTimeout(refine_timer);
    }

    const prompt = result.prompt || (type === "story" ? "" : trimmed_text);
    const out_negative = is_draft ? result.negative_prompt || base_negative : merge_negative_terms(base_negative, result.negative_prompt);

    if (!prompt && type === "story") {
      return { prompt: "", negative_prompt: out_negative, error: "Visualizer returned empty prompt" };
    }

    return { prompt, negative_prompt: out_negative };
  } catch (err) {
    if (is_abort_error(err, signal)) throw err;
    return {
      prompt:
        is_draft ? trimmed_text
        : type === "story" ? ""
        : [style_def?.prompt, trimmed_text].filter(Boolean).join(", "),
      negative_prompt: base_negative,
      error: err?.message || String(err),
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
 * @param {any} [options.target_entity=null]
 * @param {boolean} [options.background=false]
 * @returns {Promise<any>}
 */
async function resolve_story_image_prompt(envision_source, target_mode, entity, fallback_prompt, signal) {
  let refined_prompt = fallback_prompt;
  let enhanced_negative = "";
  try {
    const story_style = session.active_story?.visual_style || null;
    const enhanced = await refine_image_prompt(envision_source, target_mode, entity, story_style, signal);
    if (enhanced?.prompt) refined_prompt = enhanced.prompt;
    if (enhanced?.negative_prompt) enhanced_negative = enhanced.negative_prompt;
  } catch (envision_err) {
    console.warn("[capture_story_image] Envision failed, falling back to draft prompt:", envision_err);
  }
  return { refined_prompt: refined_prompt || envision_source, enhanced_negative };
}

async function commit_story_image_result(story_id, placeholder_id, attach_idx, target_mode, refined_prompt, result) {
  if (session.active_id !== story_id || !placeholder_id) return;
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

async function handle_capture_error(err, { subject, story_id, placeholder_entry, attach_idx, target_mode, refined_prompt, prompt, signal }) {
  const aborted = is_abort_error(err, signal);
  if (!aborted) console.error(`[capture_story_image: ${subject}]`, err);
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
}

export async function capture_story_image({ subject = "ai", prompt = "", kind = "", target_entity = null, background = false } = {}) {
  if (execution.busy && !background) return null;

  const story_id = session.active_id;
  if (!story_id) return null;

  const { entity, role_label, turn_type, target_mode } = resolve_capture_target(subject, kind, target_entity);
  let placeholder_entry = null;
  const attach_idx = 0;

  // Owns an AbortController so Interrupt/Unstick can cancel BOTH legs below
  // (the visualizer LLM refine leg + the diffusion dispatch). Stored on the
  // shared execution stream, which is what interrupt()/recover() abort.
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

    // Log the Shimmer placeholder BEFORE the slow visualizer LLM leg so both
    // prompt refinement and diffusion show a visible busy state.
    const envisioned_source = (prompt && prompt.trim()) || entity?.name || role_label;
    const requested_at = Date.now();
    placeholder_entry = await session.log_message("", subject, role_label, {
      turn_type,
      story_id,
      attachments: [{ src: null, metadata: { mode: target_mode, prompt: envisioned_source || prompt, requested_at } }],
    });

    const resolved = await resolve_story_image_prompt(envisioned_source, target_mode, entity, prompt, signal);
    refined_prompt = resolved.refined_prompt;

    // Update placeholder metadata once refinement settles so the Shimmer row
    // shows the refined prompt before diffusion starts.
    if (placeholder_entry?.id && refined_prompt && refined_prompt !== (envisioned_source || prompt)) {
      try {
        await session.update_attachment(placeholder_entry.id, attach_idx, { src: null, metadata: { mode: target_mode, prompt: refined_prompt, requested_at } });
      } catch {
        /* placeholder metadata sync is best-effort; diffusion still proceeds */
      }
    }

    const result = await visual_engine.generate(refined_prompt, { mode: target_mode, negative_prompt: resolved.enhanced_negative, signal });
    await commit_story_image_result(story_id, placeholder_entry?.id, attach_idx, target_mode, refined_prompt, result);
    return result;
  } catch (err) {
    await handle_capture_error(err, { subject, story_id, placeholder_entry, attach_idx, target_mode, refined_prompt, prompt, signal });
  } finally {
    if (owned_controller && execution.stream.abort_controller === controller) {
      execution.stream.abort_controller = null;
    }
    if (!background) execution.complete();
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
export async function capture_prologue_image(story_id, prologue_text, { signal = null } = {}) {
  if (signal?.aborted) return null;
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
      console.warn("[Prologue Image] Visualizer failed or was preempted, falling back to draft prompt:", refine_err);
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
    const img_result = await visual_engine.generate(final_prompt, { mode: "story", negative_prompt: refined?.negative_prompt || "", signal });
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
