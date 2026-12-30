/**
 * @file src/utils/offline.js
 * Platform boundary for Perchance plugin resolution and offline mocks.
 *
 * Consumers call `platform.generate_text`, `platform.generate_image`, and
 * `platform.fetch_web` without branching on Perchance vs. offline mode.
 */

import { IMAGE_POLICY } from "@config";

const MOCK_MESSAGE =
  `<think>Evaluating physical variables and drafting response vector.</think>\n\n` +
  `Here's a "long quote, with *italics* and **bold** and even ***both***". ` +
  `Just the *italics* and just the **bold** and here's ***both***.`;

const MOCK_CHUNK_SIZE = 4;
const MOCK_CHUNK_DELAY_MS = 15;

/** @type {Array<() => any>} */
const PLUGIN_SCOPES = [
  // Perchance `{import:...}` bindings live on pjs `root` (unreachable via normal ES scope).
  () => /** @type {any} */ (globalThis)?.root,
  () => (typeof window !== "undefined" ? window : null),
  () => (typeof window !== "undefined" && window.parent !== window ? window.parent : null),
];

/**
 * Resolves a Perchance plugin function from pjs `root`, `window`, or `window.parent`.
 * @param {string} name
 * @returns {((...args: any[]) => any) | null}
 */
function resolve_plugin(name) {
  for (const get_scope of PLUGIN_SCOPES) {
    try {
      const fn = get_scope()?.[name];
      if (typeof fn === "function") return fn;
    } catch {
      // Ignore sandboxed or cross-origin frame restrictions
    }
  }
  return null;
}

/** @returns {string} */
export function get_mock_message() {
  return MOCK_MESSAGE;
}

/**
 * Offline `generate_text` mock matching Perchance's plugin contract.
 * @param {Record<string, any>} [options]
 * @returns {null | (Promise<{ text: string }> & { stop: () => void })}
 */
export function mock_generate_text(options = {}) {
  if (options?.getMetaObject) return null;

  const deliver =
    typeof options.onChunk === "function" ? options.onChunk
    : typeof options.onToken === "function" ? options.onToken
    : null;
  const signal = options.signal ?? null;

  let abort = () => {};

  const promise = new Promise((resolve, reject) => {
    let index = 0;
    let done = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    let timer = null;

    const cleanup = () => {
      done = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      signal?.removeEventListener("abort", abort);
    };

    abort = () => {
      if (done) return;
      cleanup();
      reject(Object.assign(new Error("Generation aborted by caller."), { name: "AbortError" }));
    };

    if (signal?.aborted) {
      abort();
      return;
    }
    signal?.addEventListener("abort", abort, { once: true });

    const tick = () => {
      if (done) return;
      if (index >= MOCK_MESSAGE.length) {
        cleanup();
        resolve({ text: MOCK_MESSAGE });
        return;
      }
      deliver?.(MOCK_MESSAGE.slice(index, index + MOCK_CHUNK_SIZE));
      index += MOCK_CHUNK_SIZE;
      if (!done) timer = setTimeout(tick, MOCK_CHUNK_DELAY_MS);
    };

    tick();
  });

  return Object.assign(promise, { stop: abort });
}

/**
 * Builds a spoiler-free SVG placeholder data URI for offline image generation.
 * @param {string} [resolution]
 * @returns {string}
 */
function create_offline_svg(resolution) {
  const [raw_w, raw_h] = String(resolution ?? "").split("x");
  const { width: default_w, height: default_h } = IMAGE_POLICY.RESOLUTIONS.portrait;
  const width = parseInt(raw_w, 10) || default_w;
  const height = parseInt(raw_h, 10) || default_h;

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="100%" height="100%" fill="#1a1a24"/>` +
    `<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#8888aa" font-family="monospace" font-size="14">Offline visual preview</text>` +
    `</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * @param {Record<string, any>} [options]
 * @returns {{ dataUrl: string, inputs: { seed: number | undefined }, offline: true }}
 */
function mock_generate_image({ resolution, seed } = {}) {
  return { dataUrl: create_offline_svg(resolution), inputs: { seed }, offline: true };
}

function is_local_dev() {
  if (typeof window === "undefined") return false;
  if (typeof process !== "undefined" && process.env?.VITEST) return false;
  const host = window.location?.hostname;
  return host === "localhost" || host === "127.0.0.1" || Boolean(import.meta.env?.DEV);
}

/**
 * Routes outbound requests through `super-fetch-plugin`, falling back to native
 * `fetch()` only on local dev servers (never Vitest or production).
 * @param {string} url
 * @returns {Promise<any>}
 */
async function fetch_web(url) {
  const engine = resolve_plugin("fetch_web");

  if (!engine) {
    if (!is_local_dev()) {
      throw new Error("fetch_web plugin unavailable. Bind fetch_web to super-fetch-plugin in the Perchance left panel, then reload.");
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Page returned HTTP ${res.status}.`);
    return res;
  }

  let response;
  try {
    response = await engine(url);
  } catch (error) {
    throw new Error(`Network request to "${url}" failed.`, { cause: error });
  }

  if (typeof response?.status === "number" && (response.status < 200 || response.status >= 300)) {
    throw new Error(`Page returned HTTP ${response.status}.`);
  }

  return response;
}

export const platform = Object.freeze({
  /** @param {Record<string, any>} [options] */
  generate_text: (options = {}) => (resolve_plugin("generate_text") ?? mock_generate_text)(options),

  /** @param {Record<string, any>} [options] */
  generate_image: (options = {}) => (resolve_plugin("generate_image") ?? mock_generate_image)(options),

  fetch_web,
});
