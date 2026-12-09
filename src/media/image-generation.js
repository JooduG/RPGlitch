/**
 * @file src/media/image-generation.js
 * 👁️ SENSORY CORTEX - STATELESS PERCHANCE IMAGE DISPATCHER (Rank 2, media)
 *
 * Pure Rank 2 Perchance visual generation dispatcher (`visual_engine` with
 * `generate`, `generate_candidates`, and `reset`). Prompt builders
 * (`sanitize_visual_text`, `resolve_image_resolution`) live canonically in
 * `@simulation`; in-flight attachment locks and ghost sweeps live in `@engine`.
 */

import { IMAGE_RESOLUTIONS, TIMING_MS } from "@config";
import { resolve_image_resolution, sanitize_visual_text } from "@simulation";
import { CircuitBreaker, generate_secure_seed, resolve_perchance_plugin } from "@utils";

const visual_circuit_breaker = new CircuitBreaker();

function create_abort_error() {
  return new DOMException("Image generation aborted by user.", "AbortError");
}

/**
 * Generates an offline SVG data URI fallback for test/offline environments.
 * Renders a neutral label on purpose: the prompt text can contain spoilers
 * (character names, scene beats) and must never show in the feed.
 * @param {string} resolution
 * @returns {string}
 */
function create_offline_svg(resolution) {
  const [width_str, height_str] = String(resolution).split("x");
  const width = parseInt(width_str, 10) || IMAGE_RESOLUTIONS.portrait.width;
  const height = parseInt(height_str, 10) || IMAGE_RESOLUTIONS.portrait.height;
  const label = "Offline visual preview";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#1a1a24"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#8888aa" font-family="monospace" font-size="14">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Stops a pending Perchance generation promise and suppresses unhandled rejections.
 * @param {any} pending
 */
function stop_pending(pending) {
  try {
    if (typeof pending?.stop === "function") pending.stop();
  } catch {
    /* best-effort cancellation */
  }
  if (typeof pending?.then === "function") pending.then(null, () => {});
}

/**
 * Runs one plugin attempt against the ceiling timeout.
 * @template T
 * @param {Promise<T>} pending
 * @param {AbortSignal | null} [signal=null]
 * @returns {Promise<T>}
 */
function with_attempt_timeout(pending, signal = null) {
  let timer;
  let on_abort = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      stop_pending(pending);
      reject(new Error("IMAGE_ATTEMPT_TIMEOUT: Engine did not settle in time."));
    }, TIMING_MS.CEILING);
    if (signal) {
      on_abort = () => {
        clearTimeout(timer);
        stop_pending(pending);
        reject(create_abort_error());
      };
      signal.addEventListener("abort", on_abort, { once: true });
    }
  });
  return Promise.race([pending, timeout]).finally(() => {
    clearTimeout(timer);
    if (signal && on_abort) signal.removeEventListener("abort", on_abort);
  });
}

export const visual_engine = {
  /**
   * Dispatches a single Perchance image generation request (or offline SVG fallback).
   * @param {string} prompt
   * @param {Object} [options={}]
   * @param {string} [options.mode="solo_entity"]
   * @param {string} [options.negative_prompt=""]
   * @param {string} [options.resolution]
   * @param {number} [options.seed]
   * @param {AbortSignal} [options.signal]
   * @param {Function} [options.engine] - Injectable mock engine for testing
   * @returns {Promise<{ image_url: string, seed: number, metadata: Record<string, any> }>}
   */
  async generate(prompt, options = {}) {
    const dims = resolve_image_resolution(options.mode || "solo_entity");
    const resolution = options.resolution || `${dims.width}x${dims.height}`;
    // The host image plugin evaluates prompt text as Perchance template syntax
    // (`{...}` / `[...]` are structural). Sanitize first so a persisted raw-JSON
    // blob or stray braces can never throw a curly-bracket mismatch downstream.
    const clean_prompt = sanitize_visual_text(prompt);
    const clean_negative = sanitize_visual_text(options.negative_prompt || "");
    const seed = options.seed ?? generate_secure_seed();

    if (options.signal?.aborted) {
      throw create_abort_error();
    }

    const raw_engine = options.engine || resolve_perchance_plugin("generate_image");
    if (!raw_engine) {
      return { image_url: create_offline_svg(resolution), seed, metadata: { resolution, seed, offline: true } };
    }

    return await visual_circuit_breaker.execute(async () => {
      if (options.signal?.aborted) {
        throw create_abort_error();
      }

      let result = raw_engine({ prompt: clean_prompt, negativePrompt: clean_negative, resolution, seed });
      if (result && typeof result.then === "function") {
        result = await with_attempt_timeout(result, options.signal);
      }

      const image_url = typeof result === "string" ? result : result?.dataUrl;
      if (!image_url) {
        throw new Error("EMPTY_IMAGE_RESPONSE: Engine returned no image URL");
      }

      const resolved_seed = typeof result === "object" && result?.inputs?.seed != null ? Number(result.inputs.seed) : seed;
      return { image_url, seed: resolved_seed, metadata: { resolution, seed: resolved_seed, offline: false } };
    });
  },

  async generate_candidates(prompt, options = {}) {
    const count = options.count ?? 3;
    const base_options = {
      mode: options.mode || "solo_entity",
      negative_prompt: options.negative_prompt,
      resolution: options.resolution,
      signal: options.signal,
    };
    const settled = await Promise.all(
      Array.from({ length: count }, (_, index) =>
        visual_engine
          .generate(prompt, base_options)
          .then((payload) => (payload?.image_url ? { index, url: payload.image_url, metadata: payload.metadata || {} } : null))
          .catch((err) => {
            console.warn(`[visual_engine] Candidate ${index + 1}/${count} failed:`, err?.message || err);
            return null;
          }),
      ),
    );
    return settled.filter(Boolean);
  },

  reset() {
    visual_circuit_breaker.reset();
  },
};
