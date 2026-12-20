/**
 * @file src/engine/lifecycle.js
 * Entity birth + import orchestration (engine rank): Caretaker structuring,
 * IndexedDB persistence, and portrait generation. Pure record shapes live
 * in `@data`; all LLM inference stays here in the engine.
 */

import { apply_profile_to_entity, create_entity, detect_card_format, entities, normalize_entity, parse_character_card } from "@data";
import { visual_engine } from "@media";
import { fetch_image_prompt_parts } from "@simulation";
import { app, session } from "@state";
import { extract_entity_name } from "@utils";
import { run_schema_extraction_step } from "./turns.js";
import { get_transport } from "./transport.js";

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
 * Creates a character or fractal entity, optionally structures raw prose via
 * Caretaker, persists to IndexedDB, and triggers portrait generation.
 *
 * @param {"character" | "fractal"} type
 * @param {Record<string, any>} [draft={}]
 * @param {Record<string, any>} [options={}]
 * @returns {Promise<any>}
 */
function schedule_portrait_generation(saved_entity, entity_type, name) {
  if (typeof visual_engine?.generate !== "function" || typeof window === "undefined") return;
  try {
    const parts = fetch_image_prompt_parts(saved_entity);
    const portrait_prompt = saved_entity.modifiers?.prompt || parts.prompt || saved_entity.summary || saved_entity.name;
    const portrait_negative = saved_entity.modifiers?.negative_prompt || parts.negative_prompt || "";
    const portrait_promise = visual_engine
      .generate(portrait_prompt, { mode: "small_square", negative_prompt: portrait_negative })
      .then(async (image_result) => {
        if (!image_result?.image_url || !saved_entity.id) return;
        if (typeof session.update_entity === "function") {
          await session.update_entity(entity_type, saved_entity.id, { profile_picture: image_result.image_url });
        } else {
          await entities.update(saved_entity.id, { profile_picture: image_result.image_url });
        }
        await app.load_entities?.();
      });
    if (portrait_promise && typeof portrait_promise.catch === "function") {
      portrait_promise.catch((error) => console.warn(`[Genesis] Portrait generation for "${name}" failed:`, error?.message || error));
    }
  } catch {
    /* portrait failure must never break genesis */
  }
}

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
  entity.is_wanderer = false;

  if (options.run_sorter || (!draft?.eternal_physical && !draft?.present_physical && (name || summary))) {
    try {
      const synthesis_source = [
        name ? `Entity Name: ${name}` : "",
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
      if (!name) {
        const extracted_name = extract_entity_name(rich_profile, summary);
        if (extracted_name) {
          entity.name = extracted_name;
          entity.handle = "";
          entity = normalize_entity(entity);
        }
      }
    } catch (error) {
      console.warn(`[Genesis] Synthesis failed for "${name}":`, error?.message || error);
    }
  } else if (draft && typeof draft === "object") {
    entity = apply_profile_to_entity(entity, draft);
  }

  if (name) entity.name = name;
  // Backstop: the sorter must never wipe an explicitly provided summary.
  if (summary && !entity.summary) entity.summary = summary;
  if (raw_color) entity.signature_color = raw_color;

  const saved_entity = await entities.upsert(entity);

  if (options.generate_portrait !== false) {
    schedule_portrait_generation(saved_entity, entity_type, name);
  }

  return saved_entity;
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
