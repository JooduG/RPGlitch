/**
 * @file src/engine/turns.js
 * Stateless LLM step executors (zero @state imports; transport injected).
 * Slim core: single-attempt JSON steps, no continuation fallback call,
 * inline dynamics clamping, direct visualizer parsed output.
 */

import { TEMPORAL_KEYS } from "@definitions";
import {
  compile_prompt,
  parse_tagged_fields,
  parse_think_block,
  PURPOSE_CORES,
  resolve_caretaker_target,
  safe_parse_json,
  sanitize_visual_text,
} from "@simulation";

const TERMINAL_PUNCTUATION_REGEX = /[.!?…"”'’*)\]]$/;

/**
 * Determines whether a prose lead ends with terminal punctuation and returns
 * the matching continuation separator (`"\n\n"` vs `" "`).
 *
 * @param {string} prose
 * @returns {{ ends_with_terminal: boolean, separator: string }}
 */
export function resolve_continuation_separator(prose) {
  const clean = typeof prose === "string" ? prose.trim() : "";
  const ends_with_terminal = TERMINAL_PUNCTUATION_REGEX.test(clean);
  return { ends_with_terminal, separator: ends_with_terminal ? "\n\n" : " " };
}

/**
 * Creates a streaming prefill-echo suppressor shared by the continuation
 * feed path and the ghostwrite/draft composer path. Chunks echoing `prose` or
 * `think` are swallowed. With `strip_think` (default), `<think>...</think>`
 * blocks are held back and only the post-`</think>` prose delta is emitted.
 *
 * @param {{ prose?: string, think?: string, strip_think?: boolean, on_emit?: ((delta: string, is_first: boolean) => void) | null }} [options={}]
 * @returns {(chunk: string) => string} handler returning the emitted delta ("" when swallowed)
 */
export function create_prefill_suppressing_writer({ prose = "", think = "", strip_think = true, on_emit = null } = {}) {
  const clean_prose = String(prose || "").trim();
  const clean_think = String(think || "").trim();
  let full_accumulated = "";
  let pre_think_emitted_len = 0;
  let post_think_emitted_len = 0;
  let has_emitted_any = false;

  return (chunk) => {
    if (!chunk) return "";

    let out_chunk = chunk;
    if (!has_emitted_any) {
      if (clean_think && out_chunk.trimStart().startsWith(clean_think)) {
        out_chunk = out_chunk.trimStart().slice(clean_think.length).trimStart();
      }
      if (clean_prose && out_chunk.trimStart().startsWith(clean_prose)) {
        out_chunk = out_chunk.trimStart().slice(clean_prose.length).trimStart();
      }
      if (!out_chunk) return "";
    }

    if (!strip_think) {
      const is_first = !has_emitted_any;
      has_emitted_any = true;
      if (typeof on_emit === "function") on_emit(out_chunk, is_first);
      return out_chunk;
    }

    full_accumulated += out_chunk;
    const close_match = /<\/think\s*>/i.exec(full_accumulated);
    if (!close_match) {
      const opened =
        /<think[\s>]/i.test(full_accumulated) || full_accumulated.trimStart() === "<" || /<t(?:h(?:i(?:n(?:k)?)?)?)?$/i.test(full_accumulated.trimEnd());
      if (opened) return "";
      const cleaned = full_accumulated.trimStart();
      const delta = cleaned.slice(pre_think_emitted_len);
      if (delta) {
        const is_first = !has_emitted_any;
        has_emitted_any = true;
        pre_think_emitted_len = cleaned.length;
        if (typeof on_emit === "function") on_emit(delta, is_first);
        return delta;
      }
      return "";
    }
    const cleaned = full_accumulated.slice(close_match.index + close_match[0].length).trimStart();
    const delta = cleaned.slice(post_think_emitted_len);
    if (delta) {
      const is_first = !has_emitted_any;
      has_emitted_any = true;
      post_think_emitted_len = cleaned.length;
      if (typeof on_emit === "function") on_emit(delta, is_first);
      return delta;
    }
    return "";
  };
}

function extract_think_and_body(raw, start_with = "") {
  const { think, prose } = parse_think_block(raw, start_with);
  return { think: think || "", body: (prose || "").trim() };
}

/**
 * Shared JSON-step core: streams a compiled prompt once, extracts `<think>`,
 * and parses the JSON payload. No retry — transport/gate owns reliability.
 *
 * @param {object} params
 * @param {object} params.transport
 * @param {string} params.prompt
 * @param {string} params.start_prefix
 * @param {AbortSignal | null} [params.signal=null]
 * @param {"foreground" | "background"} [params.priority="foreground"]
 * @returns {Promise<{ raw: string, think: string, body: string, parsed: any }>}
 */
async function run_json_step({ transport, prompt, start_prefix, signal = null, priority = "foreground" }) {
  const stream_options = { startWith: start_prefix, signal, silent: true, ...(priority === "background" ? { priority: "background" } : {}) };
  const raw = await transport.stream(prompt, stream_options);

  const { think, body } = extract_think_and_body(raw, start_prefix);
  const parsed = safe_parse_json(body) || safe_parse_json(raw, { prefix: start_prefix });

  return { raw, think, body, parsed };
}

/**
 * Turn 1: Character prose streaming.
 */
export async function run_generation_step({
  transport,
  round = 1,
  entities = {},
  history = [],
  narrative_style = null,
  query_vector = null,
  memory_vectors = null,
  physics_cue = "",
  skip_physics = false,
  onChunk = null,
  signal = null,
}) {
  const active_physics_cue = !skip_physics ? physics_cue : "";
  const prompt = compile_prompt({
    core: "CHARACTER",
    round,
    entities,
    history,
    task_options: { narrative_style, query_vector, memory_vectors, physics_cue: active_physics_cue },
  });
  const start_with = PURPOSE_CORES.CHARACTER.start_with();

  const raw = await transport.stream(prompt, { onChunk, startWith: start_with, signal, silent: true });
  const { think, body: prose } = extract_think_and_body(raw, start_with);

  return { raw, think, prose };
}

/**
 * Turn 2 continue-in-place: resumes via startWith with echoed-prefix
 * stripping. No fallback second call — an empty continuation fuses to the
 * existing prose as-is.
 */
export async function continue_generation_step({
  transport,
  round = 1,
  entities = {},
  history = [],
  target_prose = "",
  target_think = "",
  narrative_style = null,
  onChunk = null,
  signal = null,
}) {
  const prompt = compile_prompt({ core: "CHARACTER", round, entities, history, task_options: { narrative_style } });

  const clean_prose = typeof target_prose === "string" ? target_prose.trim() : "";
  const clean_think = typeof target_think === "string" ? target_think.trim() : "";
  const { separator } = resolve_continuation_separator(clean_prose);
  const prose_lead = clean_prose ? `${clean_prose}${separator}` : "";

  let start_with = "<think>";
  if (clean_think) {
    start_with = `<think>${clean_think}</think>\n${prose_lead}`;
  } else if (clean_prose) {
    start_with = prose_lead;
  }

  const raw = await transport.stream(prompt, { onChunk, startWith: start_with, signal, silent: true });

  const { think, prose } = parse_think_block(raw);

  let continuation_prose = prose;
  if (clean_prose && continuation_prose.startsWith(clean_prose)) {
    continuation_prose = continuation_prose.slice(clean_prose.length).trimStart();
  }

  const final_fused_prose = clean_prose ? `${clean_prose}${continuation_prose ? `${separator}${continuation_prose}` : ""}` : continuation_prose;

  return { raw, think: think || clean_think, prose: final_fused_prose, continuation_prose };
}

/**
 * Turn 3: Caretaker background memory and quadrant consolidation.
 */
export async function run_memory_consolidation_step({ transport, round = 1, entities = {}, history = [], target_entity_key = null, signal = null }) {
  if (signal?.aborted) {
    throw new Error("Stream aborted by user.");
  }

  const target = target_entity_key || resolve_caretaker_target((Number(round) || 1) - 1);
  const prompt = compile_prompt({ core: "CARETAKER", round, entities, history, task_options: { target_entity_key: target } });
  const start_prefix = PURPOSE_CORES.CARETAKER.start_with();
  const { raw, think, parsed } = await run_json_step({ transport, prompt, start_prefix, signal, priority: "background" });

  const parse_succeeded = Boolean(parsed);
  const _thought_process = think || parsed?._thought_process || "";
  const fields = Object.fromEntries(TEMPORAL_KEYS.map((key) => [key, typeof parsed?.[key] === "string" ? parsed[key] : ""]));
  const combined_bracket_text = Object.values(fields).filter(Boolean).join("\n");

  return { raw, target, parse_succeeded, _thought_process, fields, ...fields, brackets: parse_tagged_fields(combined_bracket_text) };
}

/**
 * Visualizer step: refines an image prompt draft into sanitized diffusion prompts.
 * Direct parsed output only — no raw-text rescue. Empty parse yields empty
 * prompts and the caller falls back to its draft.
 */
export async function run_image_prompt_step({
  transport,
  round = 1,
  entities = {},
  image_prompt = "",
  image_negative_prompt = "",
  target_type = "character",
  signal = null,
}) {
  if (signal?.aborted) {
    throw new Error("Stream aborted by user.");
  }

  const prompt = compile_prompt({ core: "VISUALIZER", round, entities, task_options: { image_prompt, image_negative_prompt, target_type } });
  const start_prefix = PURPOSE_CORES.VISUALIZER.start_with();
  const { raw, think, parsed } = await run_json_step({ transport, prompt, start_prefix, signal, priority: "background" });

  const candidate_prompt = typeof parsed?.prompt === "string" ? parsed.prompt.trim() : "";
  const candidate_negative = typeof parsed?.negative_prompt === "string" ? parsed.negative_prompt.trim() : "";
  const thought_process = think || (typeof parsed?._thought_process === "string" ? parsed._thought_process.trim() : "");

  return {
    prompt: sanitize_visual_text(candidate_prompt),
    negative_prompt: sanitize_visual_text(candidate_negative),
    _thought_process: thought_process,
    raw: raw || "",
  };
}

/**
 * Profile extraction step: structures raw prose into 4-quadrant profile JSON.
 */
export async function run_schema_extraction_step({ transport, input_data = "", type = "character", signal = null }) {
  if (signal?.aborted) {
    throw new Error("Stream aborted by user.");
  }

  const prompt = compile_prompt({
    core: "CARETAKER",
    round: 1,
    entities: {},
    task_options: { target_name: type === "fractal" ? "New Fractal" : "New Character", target_type: type, input_data },
  });
  const start_prefix = PURPOSE_CORES.CARETAKER.start_with();
  const { parsed } = await run_json_step({ transport, prompt, start_prefix, signal, priority: "background" });

  return parsed;
}

/**
 * Coordinates Character turn generation for a round.
 */
export async function run_round({
  transport,
  round = 1,
  entities = {},
  history = [],
  narrative_style = null,
  query_vector = null,
  memory_vectors = null,
  physics_cue = "",
  onChunk = null,
  signal = null,
}) {
  const character_turn = await run_generation_step({
    transport,
    round,
    entities,
    history,
    narrative_style,
    query_vector,
    memory_vectors,
    physics_cue,
    onChunk,
    signal,
  });

  return { character_turn };
}
