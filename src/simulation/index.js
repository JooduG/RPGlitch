/**
 * src/simulation/index.js
 * ============================================================================
 * 🧬 SIMULATION ENGINE BARREL (@simulation — Rank 1)
 * ============================================================================
 *
 * Public Rank 1 API surface re-exporting:
 * - `./brackets.js`     (tagged-field parsing, epistemic filtering, deltas)
 * - `./llm-output.js`   (LLM sanitization, think parsing, prose detox)
 * - `./history.js`      (beat normalization, transcript & tempo helpers)
 * - `./dynamics.js`     (step reducer, directives, caretaker & image triggers)
 * - `./retrieval.js`    (Two-Tier Sieve RAG memory ranking & budgeting)
 * - `./prompts.js`      (7-block Spine prompt compiler & visual optics)
 * - `./detox-rules.js`  (cliché detox rule registry, leaf module)
 * - `./detox.js`        (message parsing & display; re-exports DETOX_RULES)
 * ============================================================================
 */

export * from "./brackets.js";
export * from "./llm-output.js";
export * from "./history.js";
export * from "./dynamics.js";
export * from "./retrieval.js";
export * from "./prompts.js";
export * from "./detox.js";
