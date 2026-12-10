/**
 * src/simulation/index.js
 * ============================================================================
 * 🧬 SIMULATION ENGINE BARREL (@simulation — Rank 1)
 * ============================================================================
 *
 * Public Rank 1 API surface re-exporting:
 * - `./brackets.js`     (tagged-field parsing, epistemic filtering, deltas)
 * - `./intake-editor.js` (LLM→DB cleaning: think parsing, JSON recovery, prose detox)
 * - `./history.js`      (beat normalization, transcript & tempo helpers)
 * - `./dynamics.js`     (step reducer, directives, caretaker & image triggers)
 * - `./retrieval.js`    (Two-Tier Sieve RAG memory ranking & budgeting)
 * - `./prompts.js`      (7-block Spine prompt compiler & visual optics)
 * - `./proofreader.js`  (DB→UI rendering; re-exports DETOX_RULES from @definitions)
 * ============================================================================
 */

export * from "./brackets.js";
export * from "./intake-editor.js";
export * from "./history.js";
export * from "./dynamics.js";
export * from "./retrieval.js";
export * from "./prompts.js";
export * from "./proofreader.js";
