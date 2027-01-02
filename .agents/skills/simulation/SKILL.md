---
name: simulation
description: Operational runbook for RPGlitch's simulation engine (`src/engine/`), prompt compilation, Sieve RAG memory, and stateless vector physics (`src/simulation/`). Use when modifying `transport.js`, `turns.js`, `scenography.js`, `lifecycle.js`, `chrono.svelte.js`, `prompts.js`, `retrieval.js`, `physics.js`, `intake-editor.js`, or `proofreader.js`. Do NOT use for UI components or runes (use `svelte`), visual tokens/layouts (use `design`), animations (use `motion`), or Web Audio/TTS (use `audio`).
---

# Simulation Engine Runbook

> **Pre-Flight Check**: Read [PITFALLS.md](./PITFALLS.md) before editing any simulation or engine module.

> **Spec Boundary**: Authoritative product specs live in [README.md](../../../README.md) and [AGENTS.md](../../../AGENTS.md). This skill covers **how** to modify and verify the live engine in `src/engine/` and pure simulation logic in `src/simulation/`.

---

## 1. Live Engine Map

### Rank 4 (`src/engine/`)

- **Transport (`src/engine/transport.js`)**: `get_transport()`, `create_live_stream_fn()`, `is_abort_error()`, `get_mock_message()`; delegates single-flight FIFO queuing (`enqueue_llm_job`, started jobs never interrupted) to `src/utils/async.js`.
- **Stateless Turn Steps (`src/engine/turns.js`)**: Zero `@state` imports.
  - **Character Turn**: `run_generation_step`, `continue_generation_step`, `resolve_continuation_separator`.
  - **Background / Schemas**: `run_memory_consolidation_step`, `run_schema_extraction_step`, `run_image_prompt_step`.
- **Scenography (`src/engine/scenography.js`)**: `refine_image_prompt`, `capture_prologue_image`, `capture_story_image`.
- **Lifecycle (`src/engine/lifecycle.js`)**: `parse_entity_profile` (used by Profile Enhance; all import/export and Source Payload creation were purged — entity creation is Create New only).
- **Facade & Orchestration (`src/engine/chrono.svelte.js`, `src/engine/caretaker.js`, `src/engine/vectors.js`)**: `chrono_engine`, `generate_closing`, `generate_user_draft`, `run_mock` (`chrono.svelte.js`); `write_back_turn_state` and single-flight `dispatch_consolidation` / `run_consolidation_pass` (`caretaker.js`); `compute_turn_physics` and `hydrate_retrieval_context` (`vectors.js`).

### Rank 1 (`src/simulation/`)

- **Prompt Compilation (`src/simulation/prompts.js`)**: 3 live `PURPOSE_CORES` (`CHARACTER`, `CARETAKER`, `VISUALIZER`). `compile_prompt()` renders world blocks (`<REALITY>`, `<CHARACTERS>`, `<SCENARIO>`, `<TRAJECTORY>`) via one `FIELDS`-driven loop over active entities and `FIELD_KEYS` (skipping `past`, which enters only via `<MEMORIES>`). `VISUALIZER` (`see_hidden: "none"`) filters to physical fields only (`key.endsWith("_physical") && !key.endsWith("_non_physical")`); `CARETAKER` renders only the single target entity in world blocks while keeping multi-entity `<MEMORIES>` retrieval so deltas do not contradict other entities; `Agenda` (`future`) renders strictly in `<TRAJECTORY>` attributed per `@HANDLE`. Keep Block 1 (`<SYSTEM>` / `<AXIOMATIC_CONSTITUTION>`) byte-identical across turns for KV-cache reuse.
- **Narrative Style (`<NARRATIVE_STYLE>`)**: Keep all narrative style text gathered inside the single `<NARRATIVE_STYLE id="..." voice="...">` block rendered by `render_narrative_style_block()` in `src/simulation/prompts.js` (never scatter style text into `<TASK>` or `<PROTOCOLS>`). Include the governing-voice framing line before each style prompt, author each prompt with one in-register voice-seed sentence in `src/definitions/narrative-styles.js`, and emit a `console.warn` naming any unknown or empty non-default style key.
- **Memory & Budgets (`src/simulation/retrieval.js`, `src/simulation/prompts.js`)**: `compile_prompt()` measures the guaranteed block (fixed blocks + `<RECENT>`) against `CONTEXT_BUDGET.IDEAL_MAX_MULTIPLIER` (`0.85`) of `get_context_window_tokens()` (`idealMaxContextTokens` or `8192`) and passes the remaining budget to Two-Tier Sieve RAG (`select_context_memories()`) with MMR diversity reranking and write-time supersede dedup (`find_superseded_memory_keys`).
- **Caretaken Eviction & Lock (`src/simulation/history.js`, `src/data/story-library.js`, `src/engine/caretaker.js`)**: `select_caretaker_history()` marks rounds within `CONTEXT_BUDGET.MIN_RECENT_ROUNDS` (`3`) as `context_only="true"` (so fresh stories intentionally skip Caretaker on Rounds 1–3 and run their first pass at Round 4), omits entries already stamped by the target, and caps eligible rounds oldest-first FIFO by both `history_budget_tokens` and `max_rounds` (`CONTEXT_BUDGET.MAX_BATCH_ROUNDS`, `16`). Shrink-retry reuses `MIN_RECENT_ROUNDS`. Bound Caretaker history selection and shrink-retry by atomic **rounds**, never individual turn counts, and keep `CONTEXT_BUDGET` in `src/config.js` as the shared round-budget home rather than duplicating literals. In `run_consolidation_pass()`, never leave silent early returns (log a one-line `console.warn("[Caretaker] ...")` with the skip reason) and defer `session.back_shot_cursor` advancement until after `eligible_ids_in(used_history).length > 0` so skipped passes do not burn rotation slots. `resolve_caretaker_target()` lives in `history.js`. `mark_caretaken()` stamps `meta.caretaken` on consolidated turns; the first stamp locks Edit/Delete, and entries stamped by all rotation entities are evicted from `reconstruct_history_from_feed()`.
- **Stateless Vector Physics (`src/simulation/physics.js`)**: `select_speaker_turns()` and `evaluate_round_physics()` normalize input vectors at entry and compute `step_distance`, `stagnation`, `future_alignment`, and flags (`STALL`, `FUTURE_APPROACH`) over the last `<= 8` same-speaker turns.
  - **Same-Speaker Comparison**: Always compare `user <-> user` (pre-turn) and `ai <-> ai` (post-turn) via `select_speaker_turns()` — never compare a short `user`-only vector against blended `(user + ai)` mean vectors.
  - **Hysteresis on Threshold Cues**: Pair embedding crossing thresholds with a re-arm band (`> 0.785` fire, `<= 0.755` re-arm) to prevent dip-and-recross jitter spam.
- **Brackets, Cleaning & Rendering (`src/simulation/brackets.js`, `intake-editor.js`, `proofreader.js`)**: `format_tagged_fields`, `apply_tagged_field_deltas`, `parse_think_block`, `sanitize_visual_text`.

---

## 2. Execution Workflow

1. **Ground**: Read [PITFALLS.md](./PITFALLS.md) and the target `src/engine/` or `src/simulation/` module(s).
2. **Preserve Prefix & Agency**: Keep `<SYSTEM>` / `<AXIOMATIC_CONSTITUTION>` byte-identical across turns and never emit user-persona speech/thoughts.
3. **Verify Epistemic & Visual Filters**: Ensure `format_tagged_fields` (`src/simulation/brackets.js`, including `visual_only` and `see_hidden: "none"`) remains intact inside `compile_prompt()`.
4. **In-Folder Imports**: Use relative `./file.js` imports inside `src/engine/` (never `@engine`).
5. **Test**: Run `pnpm run agent:test:simulation` and `pnpm run test:src` after edits (never invoke `node .agents/skills/simulation/scripts/sim-check.js` directly—Node lacks Vite `@alias` resolution).
6. **Zero-Edit Offline Verification (Vite)**: To inspect compiled prompts without editing `src/`, define `window.generate_text` in DevTools (picked up by `resolve_plugin("generate_text")` in `src/utils/offline.js`) to record `options.instruction()` and replay `MOCK_MESSAGE`. To verify Tier 0 BM25 fallback, override `navigator.gpu` to `undefined` via a pre-boot `initScript` (`Object.defineProperty(navigator, 'gpu', { value: undefined, configurable: true })`). In IndexedDB `rpglitch`, vectors live in `memory_vectors` and turns in `simulation_log`.

---

## 3. Counter-Rationalization Table

| Excuse                                             | Reality                                                                                          |
| :------------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| "I'll just put the round number in `<SYSTEM>`."    | Breaks provider KV-cache prefix reuse. Put volatile state after the static prefix.               |
| "I'll import from `@engine` inside `src/engine/`." | Causes circular barrel imports. Use relative `./file.js` inside `src/engine/`.                   |
| "It's just a small prompt tweak, no test needed."  | Prompt structure is contract-tested. Run `pnpm run agent:test:simulation` and `prompts.test.js`. |

---

## 4. Streaming Cancellation, Buffering & Focus Hygiene

- **Transport Abort Contract**: `Stop` must pass an `AbortSignal` (`options.signal`) into `run_completion()` (`src/engine/transport.js`), which races it via `Promise.race` and invokes `stop_generation(generation)` (`generation.stop()` on the Perchance `generate_text` handle), recognized via `is_abort_error(error, signal)`. Aborted turns must leave partial streamed text intact/editable and cleanly call `execution.end_stream()` in `finally`.
- **Stream-Safe Buffering**: Buffer unclosed `<think>` blocks and bracket syntax in the active tail without mutating previously completed blocks.
- **No Focus Theft**: Turn/stream completion (`execution.end_stream()`) must never steal keyboard focus from the composer (UI contract paired with [design/SKILL.md](../design/SKILL.md)).

---

## 5. Pre-Done Validation Checklist

### Tier 0 — Ship-Blockers

- [ ] `pnpm run agent:test:simulation` passes (`sim-check.test.js`).
- [ ] `pnpm run audit:aislop` reports `0` layer boundary violations.
- [ ] `pnpm run test:src` passes with `0` regressions.
- [ ] Static `<SYSTEM>` / `<AXIOMATIC_CONSTITUTION>` prefix preserved; `options.signal` -> `stop_generation()` / `is_abort_error()` intact; zero focus theft on stream completion.

### Tier 1 — Polish

- [ ] Unclosed `<think>` and bracket syntax buffer cleanly in the active tail without mutating completed blocks.
- [ ] XML handles emit `handle="..."` (never raw UUID `entity.id`); relative `./file.js` imports used inside `src/engine/`.

## Visualizer & Image-Refine Contract

- **Affirmative-Only Diffusion**: Perchance's `text-to-image-plugin` ignores `negativePrompt` empirically (even though `.perchance/docs/` and `imports/` list it). Never pass or parse `negative_prompt` / `negativePrompt`, and phrase all `VISUAL_STYLES.*.prompt` and `VISUALIZER` cues strictly affirmatively (no `"zero ..."`, `"no ..."`, or `"without ..."` negations).
- **Perchance `{A|B}` Alternation Sanitization**: Perchance evaluates balanced, flat, bracket-free `{A|B}` alternations (including `{a|}`) natively before diffusion, whereas `[KEY: ...]` brackets crash to `(syntax error)` and any unbalanced `{` kills the entire prompt. In `sanitize_visual_text()` (`src/simulation/intake-editor.js`), run `strip_malformed_braces()` **before** stripping `[KEY: ...]` and `[`/`]` so bracket-bearing/nested/pipe-less braces are stripped and unclosed `{` / stray `}` are dropped in place without flattening later valid `{A|B}` blocks.
- **VisualWing (`is_draft: true`)**: After Fetch populates `modifiers.prompt`, that text field is the sole source of truth. `VisualWing` Refine must pass `{ is_draft: true }` with `entity = null` and `explicit_style = null`, compiling strictly `<SYSTEM>` + `<TASK>` (zero `<CHARACTERS>`, `<REALITY>`, `<SCENARIO>`, and zero style re-injection).
- **Storymode & `ImagePreview` (`is_draft: false`)**: Include active story entities (`session.active_fractal` as background for characters; `{ AI, USER, FRACTAL }` for `"story"` shots) and forward `session.active_story.visual_style`.
- **Story Guard**: Never fall back to raw narrative prose inside `refine_image_prompt()` for `"story"` shots—return `prompt: ""` so callers handle retry/fallback explicitly.
- **XML Handles**: Emit `handle="..."` (never raw UUID `entity.id`) on `<MAIN_CHARACTER>`, `<COUNTERPART>`, and `<SCENARIO>`.
