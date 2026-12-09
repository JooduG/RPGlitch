/**
 * @file src/engine/steps.js
 * Stateless LLM step executors (zero @state imports; transport injected).
 */

import { TEMPORAL_KEYS } from "@definitions";
import {
  calculate_turn_tempo,
  compile_prompt,
  parse_tagged_fields,
  parse_think_block,
  PURPOSE_CORES,
  resolve_caretaker_target,
  safe_parse_json,
  sanitize_visual_text,
  step_dynamics,
  strip_cognition_blocks,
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

function extract_think_and_body(raw, start_with = "") {
  const { think, prose } = parse_think_block(raw, start_with);
  return { think: think || "", body: (prose || "").trim() };
}

function clamp_delta(value) {
  return Math.max(-20, Math.min(20, Math.round(Number(value) || 0)));
}

/**
 * Shared JSON-step core: streams a compiled prompt, extracts `<think>`, and
 * parses the JSON payload with an optional single retry on parse failure.
 *
 * @param {object} params
 * @param {object} params.transport
 * @param {string} params.prompt
 * @param {string} params.start_prefix
 * @param {AbortSignal | null} [params.signal=null]
 * @param {"foreground" | "background"} [params.priority="foreground"]
 * @param {boolean} [params.retry=false]
 * @returns {Promise<{ raw: string, think: string, body: string, parsed: any }>}
 */
async function run_json_step({ transport, prompt, start_prefix, signal = null, priority = "foreground", retry = false }) {
  const stream_options = { startWith: start_prefix, signal, silent: true, ...(priority === "background" ? { priority: "background" } : {}) };
  let raw = "";
  let first_err = null;
  try {
    raw = await transport.stream(prompt, stream_options);
  } catch (err) {
    if (!retry || signal?.aborted || err?.name === "AbortError") throw err;
    first_err = err;
  }

  // Only retry on transport failure or empty response; never burn a second call on deterministic parse failure.
  if (retry && !signal?.aborted && (first_err || !String(raw || "").trim())) {
    raw = await transport.stream(prompt, stream_options);
  }

  const { think, body } = extract_think_and_body(raw, start_prefix);
  const parsed = safe_parse_json(body) || safe_parse_json(raw, { prefix: start_prefix });

  return { raw, think, body, parsed };
}

/**
 * Turn 1: Director staging inference.
 */
export async function run_planner_step({ transport, round = 1, entities = {}, history = [], query_vector = null, memory_vectors = null, signal = null }) {
  const prompt = compile_prompt({ core: "DIRECTOR", round, entities, history, task_options: { query_vector, memory_vectors } });
  const start_prefix = PURPOSE_CORES.DIRECTOR.start_with();
  const { think, parsed } = await run_json_step({ transport, prompt, start_prefix, signal });

  if (parsed) {
    const raw_deltas = parsed?.dynamics_deltas || {};
    return {
      _thought_process: think || (typeof parsed?._thought_process === "string" ? parsed._thought_process : ""),
      directors_note: typeof parsed?.directors_note === "string" ? parsed.directors_note : "",
      dynamics_deltas: {
        chaos: clamp_delta(raw_deltas.chaos),
        intensity: clamp_delta(raw_deltas.intensity),
        openness: clamp_delta(raw_deltas.openness),
        affinity: clamp_delta(raw_deltas.affinity),
        velocity: clamp_delta(raw_deltas.velocity),
        entropy: clamp_delta(raw_deltas.entropy),
      },
      camera_note: typeof parsed?.camera_note === "string" ? parsed.camera_note : "",
    };
  }

  return {
    _thought_process: think || "Direct staging fallback.",
    directors_note: "Continue the scene naturally.",
    dynamics_deltas: { chaos: 0, intensity: 0, openness: 0, affinity: 0, velocity: 0, entropy: 0 },
    camera_note: "",
  };
}

/**
 * Turn 2: Character prose streaming.
 */
export async function run_generation_step({
  transport,
  round = 1,
  entities = {},
  history = [],
  directors_note = "",
  query_vector = null,
  memory_vectors = null,
  onChunk = null,
  signal = null,
}) {
  const turn_tempo = calculate_turn_tempo(history);
  const is_character = Boolean(entities.AI && entities.AI.type !== "fractal");
  const prompt = compile_prompt({ core: "CHARACTER", round, entities, history, task_options: { directors_note, turn_tempo, query_vector, memory_vectors } });
  const start_with = PURPOSE_CORES.CHARACTER.start_with({ is_character, directors_note });

  const raw = await transport.stream(prompt, { onChunk, startWith: start_with, signal, silent: true });
  const { think, body: prose } = extract_think_and_body(raw, start_with);

  return { raw, think, prose, turn_tempo };
}

/**
 * Turn 2 continue-in-place: resumes mid-thought/prose via startWith, stripping
 * echoed prefix and falling back to history-anchored continuation on 0-token EOS.
 */
export async function continue_generation_step({
  transport,
  round = 1,
  entities = {},
  history = [],
  target_prose = "",
  target_think = "",
  onChunk = null,
  signal = null,
}) {
  const turn_tempo = 3;
  const prompt = compile_prompt({ core: "CHARACTER", round, entities, history, task_options: { turn_tempo } });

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

  let raw = await transport.stream(prompt, { onChunk, startWith: start_with, signal, silent: true });

  if (raw && !raw.includes("<think>") && clean_think) {
    raw = `${start_with}\n${raw}`;
  } else if (raw && !raw.trimStart().startsWith("<think>") && clean_think) {
    raw = `<think>${clean_think}</think>\n${raw}`;
  }

  const { think, prose } = parse_think_block(raw);

  let continuation_prose = prose;
  if (clean_prose && continuation_prose.startsWith(clean_prose)) {
    continuation_prose = continuation_prose.slice(clean_prose.length).trimStart();
  }

  if (!continuation_prose.trim() && clean_prose && !signal?.aborted) {
    const fallback_history = [...(Array.isArray(history) ? history : []), { role: "ai", text: clean_prose, round }];
    const fallback_prompt = compile_prompt({ core: "CHARACTER", round, entities, history: fallback_history, task_options: { turn_tempo } });
    const fallback_start_with =
      "<think>Continue immediately from the final sentence of my last turn with the next physical action, sensory shift, or spoken beat without repeating prior text.</think>\n";
    const fallback_raw = await transport.stream(fallback_prompt, { onChunk, startWith: fallback_start_with, signal, silent: true });
    const fallback_extracted = parse_think_block(fallback_raw && !fallback_raw.includes("<think>") ? `${fallback_start_with}${fallback_raw}` : fallback_raw);
    let fallback_delta = fallback_extracted.prose.trim();
    if (clean_prose && fallback_delta.startsWith(clean_prose)) {
      fallback_delta = fallback_delta.slice(clean_prose.length).trimStart();
    }
    if (fallback_delta) {
      continuation_prose = fallback_delta;
      raw = fallback_raw;
    }
  }

  const final_fused_prose = clean_prose ? `${clean_prose}${continuation_prose ? `${separator}${continuation_prose}` : ""}` : continuation_prose;

  return { raw, think: think || clean_think, prose: final_fused_prose, continuation_prose, turn_tempo };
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
  const { raw, think, parsed } = await run_json_step({ transport, prompt, start_prefix, signal, priority: "background", retry: true });

  const parse_succeeded = Boolean(parsed);
  const _thought_process = think || parsed?._thought_process || "";
  const fields = Object.fromEntries(TEMPORAL_KEYS.map((key) => [key, typeof parsed?.[key] === "string" ? parsed[key] : ""]));
  const combined_bracket_text = Object.values(fields).filter(Boolean).join("\n");

  return { raw, target, parse_succeeded, _thought_process, fields, ...fields, brackets: parse_tagged_fields(combined_bracket_text) };
}

/**
 * Visualizer step: refines a camera note or draft into sanitized diffusion prompts.
 */
export async function run_image_prompt_step({ transport, round = 1, entities = {}, camera_note = "", subject_kind = "character", signal = null }) {
  if (signal?.aborted) {
    throw new Error("Stream aborted by user.");
  }

  const prompt = compile_prompt({ core: "VISUALIZER", round, entities, task_options: { camera_note, subject_kind } });
  const start_prefix = PURPOSE_CORES.VISUALIZER.start_with();
  const { raw, think, body, parsed } = await run_json_step({ transport, prompt, start_prefix, signal, priority: "background", retry: true });

  let candidate_prompt = typeof parsed?.prompt === "string" ? parsed.prompt.trim() : "";
  let candidate_negative = typeof parsed?.negative_prompt === "string" ? parsed.negative_prompt.trim() : "";
  const thought_process = think || (typeof parsed?._thought_process === "string" ? parsed._thought_process.trim() : "");

  if (!candidate_prompt && (body || raw)) {
    const clean_body = strip_cognition_blocks(body || "").trim();
    const looks_like_json = (s) => s.startsWith("{") || /"(?:prompt|negative_?prompt)"\s*:/i.test(s);
    if (clean_body && clean_body !== "{}" && !looks_like_json(clean_body)) {
      candidate_prompt = clean_body;
    } else if (raw || clean_body) {
      const source = raw || clean_body;
      const p_match = /"prompt"\s*:\s*"((?:[^"\\]|\\.)*)"/i.exec(source);
      if (p_match?.[1]) {
        candidate_prompt = p_match[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\").trim();
      }
    }
    const neg_source = clean_body || raw || "";
    const n_match = /"negative(?:Prompt|_prompt)"\s*:\s*"((?:[^"\\]|\\.)*)"/i.exec(neg_source);
    if (n_match?.[1]) {
      candidate_negative = n_match[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\").trim();
    }
  }

  if (!parsed || !candidate_prompt) {
    console.warn("[run_image_prompt_step] VISUALIZER parse/empty prompt:", {
      parse_succeeded: Boolean(parsed),
      raw_length: raw?.length || 0,
      body_preview: (body || "").slice(0, 400),
      raw_preview: (raw || "").slice(0, 400),
    });
  }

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
  const { parsed } = await run_json_step({ transport, prompt, start_prefix, signal, priority: "background", retry: false });

  return parsed;
}

/**
 * Computes stepped AI and Fractal dynamics without mutating the caller's entity objects.
 */
function step_round_dynamics(entities, deltas) {
  if (!deltas) return { ai: null, fractal: null };
  const ai_entity = entities?.AI;
  const fractal_entity = entities?.FRACTAL;
  const entropy = Number(fractal_entity?.dynamics?.entropy ?? 50);

  return {
    ai:
      ai_entity && typeof ai_entity.dynamics === "object" ?
        { ...ai_entity.dynamics, ...step_dynamics(ai_entity.dynamics, ai_entity.dynamics_baseline || {}, deltas, { entropy, scope: "character" }) }
      : null,
    fractal:
      fractal_entity && typeof fractal_entity.dynamics === "object" ?
        { ...fractal_entity.dynamics, ...step_dynamics(fractal_entity.dynamics, fractal_entity.dynamics_baseline || {}, deltas, { entropy, scope: "fractal" }) }
      : null,
  };
}

/**
 * Coordinates Turn 1 (Director) and Turn 2 (Character) for a round.
 */
export async function run_round({
  transport,
  round = 1,
  entities = {},
  history = [],
  query_vector = null,
  memory_vectors = null,
  onChunk = null,
  signal = null,
}) {
  const director_staging = await run_planner_step({ transport, round, entities, history, query_vector, memory_vectors, signal });
  const stepped_dynamics = step_round_dynamics(entities, director_staging?.dynamics_deltas);
  const character_entities = {
    ...entities,
    ...(entities.AI && stepped_dynamics.ai ? { AI: { ...entities.AI, dynamics: stepped_dynamics.ai } } : {}),
    ...(entities.FRACTAL && stepped_dynamics.fractal ? { FRACTAL: { ...entities.FRACTAL, dynamics: stepped_dynamics.fractal } } : {}),
  };

  const character_turn = await run_generation_step({
    transport,
    round,
    entities: character_entities,
    history,
    directors_note: director_staging?.directors_note || "",
    query_vector,
    memory_vectors,
    onChunk,
    signal,
  });

  return { director_staging, character_turn, stepped_dynamics };
}
