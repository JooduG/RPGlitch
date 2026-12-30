/**
 * @file src/engine/lifecycle.js
 * Entity profile structuring (engine rank): Caretaker extraction for Profile Enhance.
 */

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
  } catch (error) {
    console.warn("[parse_entity_profile] Structuring failed:", error);
    return null;
  }
}
