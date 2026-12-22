/**
 * @file src/engine/transport.js
 * Single home for LLM transport: plugin discovery, local mock fallback,
 * single-flight queued streaming, and abort detection.
 */

import { TIMING_MS } from "@config";
import { execution } from "@state";
import { enqueue_llm_job, resolve_perchance_plugin } from "@utils";

export function get_mock_message() {
  return `<think>Evaluating physical variables and drafting response vector.</think>\n\nHere's a "long quote, with *italics* and **bold** and even ***both***". Just the *italics* and just the **bold** and here's ***both***.`;
}

/**
 * Checks whether an error or signal represents an aborted generation.
 *
 * @param {unknown} error
 * @param {AbortSignal | null} [signal=null]
 * @returns {boolean}
 */
export function is_abort_error(error, signal = null) {
  return error?.name === "AbortError" || String(error?.message || "").includes("aborted") || Boolean(signal?.aborted);
}

/**
 * Mock runner: streams the pinned think-block message in fixed chunks.
 */
async function run_mock_generation(payload, options = {}) {
  const text = get_mock_message();
  const chunk_size = 4;
  let index = 0;

  const deliver = (chunk) => {
    if (options.onChunk) options.onChunk(chunk);
  };

  if (!options.silent) {
    execution.start_stream(payload.node_id || "temp", payload.role || "ai");
  }
  try {
    while (index < text.length) {
      if (options.signal?.aborted) {
        const error = new Error("Generation aborted by caller.");
        error.name = "AbortError";
        throw error;
      }
      const chunk = text.slice(index, index + chunk_size);
      deliver(chunk);
      if (!options.silent) execution.update_stream(chunk);
      index += chunk_size;
      await new Promise((resolve) => setTimeout(resolve, 15));
    }
    return text;
  } finally {
    if (!options.silent) execution.end_stream();
  }
}

function to_piece(chunk) {
  return typeof chunk === "string" ? chunk : chunk?.textChunk || "";
}

function stop_generation(generation) {
  try {
    generation.stop();
  } catch {
    /* engine teardown is best-effort */
  }
}

/**
 * Single-attempt completion core: accumulates chunks and wires
 * generation.stop() before the first await. No clone retry, no dedup —
 * the single-flight queue owns serialization. A started run ends only by
 * completing, failing (including its declared timeout), or by the caller's
 * own abort signal (the user's Stop button); nothing else can interrupt it.
 */
async function run_completion(ai_engine, job, options = {}) {
  const caller_signal = options.signal || null;

  if (caller_signal?.aborted) {
    const error = new Error("Stream aborted by user.");
    error.name = "AbortError";
    throw error;
  }

  const prompt_text = typeof job.prompt === "string" ? job.prompt : "";
  const instruction = () => {
    if (typeof job.prompt === "function") return job.prompt();
    return prompt_text || String(job.prompt ?? "");
  };

  let accumulated = "";
  const handle_chunk = (chunk) => {
    const piece = to_piece(chunk);
    if (!piece) return;
    accumulated += piece;
    if (!options.silent) execution.update_stream(piece);
    if (options.onChunk) options.onChunk(piece);
  };

  const handlers = { onToken: handle_chunk, onChunk: handle_chunk };

  if (!options.silent) {
    execution.start_stream(job.node_id || "temp", job.role || "ai");
  }
  try {
    const generation = ai_engine({ instruction, startWith: options.startWith != null ? String(options.startWith) : "", signal: caller_signal, ...handlers });

    const timeout_ms = Number.isFinite(options.timeout_ms) && options.timeout_ms > 0 ? options.timeout_ms : TIMING_MS.CEILING;
    let timeout_id = null;
    let on_abort = null;
    const guards = [
      new Promise((_, reject) => {
        timeout_id = setTimeout(() => {
          stop_generation(generation);
          reject(new Error(`LLM generation timed out after ${timeout_ms}ms.`));
        }, timeout_ms);
      }),
    ];
    if (caller_signal) {
      guards.push(
        new Promise((_, reject) => {
          on_abort = () => {
            stop_generation(generation);
            const error = new Error("Stream aborted by user.");
            error.name = "AbortError";
            reject(error);
          };
          if (caller_signal.aborted) on_abort();
          else caller_signal.addEventListener("abort", on_abort, { once: true });
        }),
      );
    }

    let res;
    try {
      res = await Promise.race([Promise.resolve(generation), ...guards]);
    } finally {
      if (timeout_id !== null) clearTimeout(timeout_id);
      if (on_abort && caller_signal) caller_signal.removeEventListener("abort", on_abort);
    }
    if (caller_signal?.aborted) {
      const error = new Error("Stream aborted by user.");
      error.name = "AbortError";
      throw error;
    }
    if (typeof res === "string") return res;
    if (res?.text || res?.generatedText) return res.text || res.generatedText;
    if (accumulated) return accumulated;
    if (res != null && typeof res === "object") return String(res);
    return "";
  } finally {
    if (!options.silent) execution.end_stream();
  }
}

/**
 * Creates a live browser streaming function backed by the Perchance AI plugin,
 * falling back to the local mock runner when no plugin is present.
 */
export function create_live_stream_fn() {
  return (prompt, options = {}) => {
    if (options.is_mock) {
      return run_mock_generation({ role: options.role || "ai", node_id: options.node_id }, options);
    }

    const ai_engine = resolve_perchance_plugin("generate_text");

    if (!ai_engine || typeof ai_engine !== "function") {
      return run_mock_generation({ role: options.role || "ai", node_id: options.node_id }, options);
    }

    return enqueue_llm_job(() => run_completion(ai_engine, { prompt, role: options.role, node_id: options.node_id }, options));
  };
}

let _shared_transport = null;

/** Shared single-flight-queue-backed transport adapter for the active session. */
export function get_transport() {
  if (!_shared_transport) {
    _shared_transport = Object.freeze({ stream: create_live_stream_fn() });
  }
  return _shared_transport;
}

/**
 * Drops the shared transport adapter.
 * Test hook: forces a fresh adapter on the next get_transport() call.
 */
export function reset_transport() {
  _shared_transport = null;
}
