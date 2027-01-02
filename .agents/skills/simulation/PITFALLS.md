# Simulation Skill Pitfalls

> **Tier 2 Scar Tissue**: Empirical failure modes recorded in Triadic Entry Format (`Trigger` / `Wrong Behavior` / `Correct Behavior`).

---

## 1. Non-Deterministic Prompt Prefix (KV-Cache Miss) (Occurrences: 1)

- **Trigger**: Editing `src/simulation/prompts.js` or `compile_prompt()`.
- **Wrong Behavior**: Injecting dynamic timestamps, round numbers, or volatile entity state into the opening `<SYSTEM>` / `<AXIOMATIC_CONSTITUTION>` prefix.
- **Correct Behavior**: Keep the opening system/constitution prefix byte-identical across turns; place volatile round/state context after the static prefix.

## 2. Broken User Agency (P1 Violation) (Occurrences: 1)

- **Trigger**: Authoring or tuning the `CHARACTER` prompt core in `src/simulation/prompts.js` or turn execution in `src/engine/turns.js`.
- **Wrong Behavior**: Allowing the AI actor to generate dialogue, thoughts, or actions attributed to the user persona.
- **Correct Behavior**: Enforce strict third-person limited boundaries for non-user entities and reject/detox any user-persona speech.

## 3. Epistemic Wall Leak (`| hide` / `INVENTORY`) (Occurrences: 2)

- **Trigger**: Modifying entity rendering, `compile_prompt()`, `RelationalGraph.svelte`, or diffusion prompt builders (`src/simulation/brackets.js`, `src/simulation/prompts.js`).
- **Wrong Behavior**: Passing raw `non_physical` bracketed state (e.g., `fractal.eternal_non_physical` in `<REALITY>`, `future` in `<TRAJECTORY>`, or `eternal_non_physical` / `present_non_physical`) without `format_tagged_fields`, harvesting incoming `RelationalGraph` edges with `perspective = "owner"` outside `dev_mode`, or leaking `INVENTORY`/`STASH` into image prompts.
- **Correct Behavior**: Route **all** `physical`, `non_physical`, `<REALITY>`, and `<TRAJECTORY>` state in `compile_prompt()` through `format_tagged_fields(text, { see_hidden, is_counterpart })`, pass `perspective = app.settings.dev_mode ? "omniscient" : "other"` for incoming `RelationalGraph` edges, and let `PURPOSE_CORES.VISUALIZER` enforce `see_hidden: "none"` + `visual_only: true` through `format_tagged_fields()`.

## 4. Value-Referenced `[KEY: ... @TARGET ...]` & `<MEMORIES>` Key Preservation (Occurrences: 1)

- **Trigger**: Authoring relationship brackets, Caretaker prompt instructions, or `<MEMORIES>` rendering in `src/simulation/prompts.js` and `src/simulation/brackets.js`.
- **Wrong Behavior**: Requiring `[@TARGET: ...]` as the bracket key (LLMs naturally emit `[GOAL: ... @TARGET ...]` and key-based entries clobber multiple facets toward the same target) or rendering `m.text` alone in `<MEMORIES>` (drops `m.key`).
- **Correct Behavior**: Use value-referenced `[KEY: ... @TARGET ... | flags]`, inject active-cast `@HANDLE` slugs into `PURPOSE_CORES.CARETAKER`, and render `[${m.key}: ${m.text}]` in `<MEMORIES>`.

## 5. Prologue Fractal Identity & Opening Turn Duplication (Occurrences: 1)

- **Trigger**: Editing `generate_opening()` or `run_turn()` in `src/engine/chrono.svelte.js`.
- **Wrong Behavior**: Passing `AI: fractal_quadrant` into `compile_prompt()` during the prologue (which anthropomorphizes the Fractal as `<MAIN_CHARACTER>` and duplicates `<TRAJECTORY>`/`<MEMORIES>`), or passing `prologue_text` into `run_turn()` as a `user` message.
- **Correct Behavior**: Omit `AI` in `generate_opening()` (`entities: { USER: user_quadrant, FRACTAL: fractal_quadrant }`) and call `run_turn("", { is_opening_turn: true })` without pushing a `user` history entry.

## 6. VisualWing `is_draft` Leak & Storymode Image-Refine Routing (Occurrences: 1)

- **Trigger**: Editing `refine_image_prompt()` (`src/engine/scenography.js`), `VisualWing.svelte`, `ContextMenu.svelte`, or `ImagePreview.svelte.js`.
- **Wrong Behavior**: Sending entity blocks or `wing_visual_style` during `VisualWing` Refine (duplicates Fetch traits and overrides user edits), forwarding `subject` (`"fractal"`) instead of `target_mode` (`"story"`) on `"Generate Story Image"` (strips both characters), or passing `explicit_style = null` in `ImagePreview` regeneration.
- **Correct Behavior**: Run `VisualWing` Refine with `{ is_draft: true }` (`<SYSTEM>` + `<TASK>` only, strictly from the prompt field). Keep Storymode/`ImagePreview` `is_draft: false` with `session.active_fractal` as character background and `session.active_story.visual_style`.

## 7. Double-Styling & Prompt Logic Leaking into `@media/image-generation.js` (Occurrences: 1)

- **Trigger**: Modifying image generation flows in `src/engine/scenography.js` or `src/media/image-generation.js`.
- **Wrong Behavior**: Injecting `visual_style` tokens inside `@media/image-generation.js` after `refine_image_prompt()` already ran (double-applying raw + LLM-processed styles), or forwarding `guidanceScale` instead of using the Perchance plugin default.
- **Correct Behavior**: Keep `src/media/image-generation.js` a pure transport pipe (`{ prompt, resolution, seed } -> { image_url, seed }` with `sanitize_visual_text()` at the Perchance boundary). Route all styled images through `refine_image_prompt()` -> `visual_engine.generate()`, and route all story images (manual, prologue, background beats) through `capture_story_image()`.

## 8. Stripping `sim-check.test.js` Core Markers During Prompt Compaction (Occurrences: 1)

- **Trigger**: Compacting or deslopping prose inside `PURPOSE_CORES` or `render_thinking_mode()` in `src/simulation/prompts.js`.
- **Wrong Behavior**: Dropping literal contract phrases (such as `"thinking process"` in `CHARACTER`) without checking `check_core_markers()` in `.agents/skills/simulation/scripts/sim-check.test.js`.
- **Correct Behavior**: Preserve all core-specific markers checked by `sim-check.test.js` (or update both intentionally) and run `pnpm run agent:test:simulation` immediately after any `prompts.js` edit.

## 9. Queued Background LLM Timeouts (`TIMING_MS.STEP` vs `TIMING_MS.CEILING`) & Deterministic Parse Retries (Occurrences: 1)

- **Trigger**: Adding timeouts around `priority: "background"` LLM calls (`refine_image_prompt`, `run_image_prompt_step`) queued on `enqueue_llm_job`, or configuring `run_json_step({ retry: true })`.
- **Wrong Behavior**: Using `TIMING_MS.STEP` (30s) outside the single-flight LLM gate (queue wait behind `CARETAKER` ~13s + generation ~17–20s aborts valid JSON mid-stream via `stopStream()`), or retrying non-empty unparseable responses (burning another 10–30s on deterministic parse failures).
- **Correct Behavior**: Use `TIMING_MS.CEILING` (120s) for queued background LLM calls, and restrict `run_json_step()` retries strictly to transport errors or empty/whitespace-only responses.

## 10. Model Vendor Name Bleed-Through in Canon, Comments, or Filenames (Occurrences: 1)

- **Trigger**: Documenting `<think>` mode prompts or archiving external prompt-engineering research in `.agents/skills/architect-blueprint/references/`.
- **Wrong Behavior**: Leaving third-party model vendor names (e.g., `deepseek`) in JSDoc comments, skill indexes, or reference filenames, where they bleed into agent context and terminology.
- **Correct Behavior**: Use model-agnostic domain terminology (`thinking-modes.md`, "structured `<think>` mode directives") across all code comments, filenames, and skill docs.

## 11. Unclosed XML Tag Names Inside `PURPOSE_CORES` Directives (Occurrences: 1)

- **Trigger**: Authoring or editing prose directives inside `PURPOSE_CORES.*.task_block` in `src/simulation/prompts.js` that reference XML tags (e.g., `<ROUND>`, `<MEMORIES>`).
- **Wrong Behavior**: Writing literal angle-bracketed tag names like `` `<ROUND>` `` inside `<TASK>`, which causes the XML envelope balance verifier in `prompts.test.js` and `sim-check.test.js` to flag an unclosed tag.
- **Correct Behavior**: Refer to XML tag names in prose directives without angle brackets (e.g., `` `ROUND` ``), reserving `<TAG>...</TAG>` strictly for balanced XML blocks.

## 12. Conflating "Turn" / History Entry Count with "Round" (Occurrences: 1)

- **Trigger**: Designing or slicing history windows (`MIN_RECENT_ROUNDS`, Caretaker cutoffs, or `<RECENT>` floors) in `src/simulation/history.js` or `src/simulation/prompts.js`.
- **Wrong Behavior**: Treating `history.length` or `history.slice(-N)` as a round count. A **turn** produces an individual message/entry; a **round** spans all turns/entries until ended by the user sending a message.
- **Correct Behavior**: Group or filter by `entry.round` (e.g., `entry.round > current_round - CONTEXT_BUDGET.MIN_RECENT_ROUNDS`) whenever enforcing a round-based floor or cutoff.

## 13. Bracketed Style Prefix Leaks & Dropped Named Style Anchors (Occurrences: 1)

- **Trigger**: Editing `src/definitions/visual-styles.js`, `sanitize_visual_text()` (`src/simulation/intake-editor.js`), or `PURPOSE_CORES.VISUALIZER` (`src/simulation/prompts.js`).
- **Wrong Behavior**: Letting `[KEY:` semantic bracket prefixes leak into diffusion prompts when stripping `[`/`]`, or letting the Visualizer's "Skip buzzwords" rule paraphrase named style/studio/artist anchors (e.g., `"Pixar"`, `"Studio Ghibli"`, `"Classic Walt Disney"`) out of the refined prompt.
- **Correct Behavior**: Strip `[A-Z][A-Z0-9_]*:\s*` prefixes in `sanitize_visual_text()`, and instruct `PURPOSE_CORES.VISUALIZER` to preserve named styles, studios, and artists from the brief verbatim.

## 14. Leaking Raw UUID `entity.id` into Prompt XML Tags (Occurrences: 1)

- **Trigger**: Editing entity XML rendering in `src/simulation/prompts.js` (`render_entity_character`, `<SCENARIO>`).
- **Wrong Behavior**: Emitting `id="${entity.id}"` on `<MAIN_CHARACTER>`, `<COUNTERPART>`, or `<SCENARIO>`, which leaks opaque backend UUIDs into the LLM prompt instead of `@HANDLE` slugs.
- **Correct Behavior**: Emit `handle="${entity.handle || tag_name}"` (and `handle="${fractal.handle || "FRACTAL"}"`) so prompt XML aligns with `@HANDLE` tokens.

## 15. Reading `execution.stream.content` After Abort & Rolling Back Persisted Partials (Occurrences: 1)

- **Trigger**: Preserving partial streamed prose on `Stop` (`AbortError`) in `run_turn()`, `continue_turn()`, or `generate_opening()` (`src/engine/chrono.svelte.js`).
- **Wrong Behavior**: Reading `execution.stream.content` inside `catch` after `transport.js` rejects (cleared earlier by `run_completion()`'s `finally { execution.end_stream(); }`), or rethrowing `AbortError` after persisting partial prose (causes `#run_advance_turn()` to roll back `session.round`).
- **Correct Behavior**: Accumulate streamed chunks locally via `onChunk` / `on_emit`, parse visible prose with `parse_think_block()`, persist non-empty partial prose (skipping Caretaker/post-physics/chime), and return `{ aborted: true, ... }` without rethrowing; only rethrow and roll back when zero visible prose arrived.

## 16. Perchance `negativePrompt` Mirage & Inline `"zero ..."` Negations (Occurrences: 1)

- **Trigger**: Editing `src/definitions/visual-styles.js`, `src/media/image-generation.js`, or `PURPOSE_CORES.VISUALIZER` (`src/simulation/prompts.js`) after reading `.perchance/docs/AGENTS.md` or `imports/text-to-image-plugin/main.pjs`.
- **Wrong Behavior**: Trusting upstream Perchance plugin docs/source that list `negativePrompt` and re-adding `negative_prompt` / `negativePrompt` fields, or writing inline negations (`"zero film grain"`, `"zero color cast"`, `"no ..."`) inside `VISUAL_STYLES.*.prompt`.
- **Correct Behavior**: Treat Perchance image generation as strictly affirmative (empirically verified 2026-12-27: `negativePrompt` is ignored in practice). Never pass or parse `negative_prompt` / `negativePrompt`, and express all medium, framing, and surface intent affirmatively (`"clean digital sensor clarity"`, `"true-to-life white balance"`, `"pristine surfaces"`).

## 17. Perchance Image Template Syntax (`{A|B}` Alternations vs. Crashing Brackets/Braces) (Occurrences: 1)

- **Trigger**: Editing `sanitize_visual_text()` (`src/simulation/intake-editor.js`), `unwrap_taxonomy_keys()` (`src/simulation/prompts.js`), or `VISUAL_STYLES.*.prompt` (`src/definitions/visual-styles.js`).
- **Wrong Behavior**: Stripping all `{`/`}` unconditionally (mangles valid `{A|B}` style alternations into literal `A|B` strings), stripping `[`/`]` before validating braces (accidentally promotes `{a [b]|c}` into a surviving alternation), or letting an unclosed `{` or nested brace reach `window.generate_image` (turns the entire prompt into `(syntax error)`).
- **Correct Behavior**: Run `strip_malformed_braces()` before `[KEY: ...]` / `[`/`]` stripping in `sanitize_visual_text()`: keep only balanced, non-nested, bracket-free `{...}` containing `|` (including `{a|}`), drop unclosed `{` and stray `}` in place so later valid alternations survive, and strip `{`/`}` from pipe-less, nested, or bracket-bearing spans.

## 18. Per-Story `entity_snapshots` Scoping & `$state.snapshot` Atomic Merges (Occurrences: 1)

- **Trigger**: Persisting entity deltas during a story (`caretaker.js` -> `session.save_entity()`) or updating `db.stories` from `$state` objects.
- **Wrong Behavior**: Hydrating `session.sync()` from global `db.entities`, writing Caretaker `past` deltas back to global `db.entities`, shallow-spreading reactive `this.active_story.entity_snapshots` into Dexie (`DataCloneError`), or firing parallel `save_entity()` calls without merging inside a transaction.
- **Correct Behavior**: Hydrate `session.sync()` from `story.entity_snapshots` first; pass `{ story_only: true }` from Caretaker writes; snapshot every payload via `$state.snapshot(...)` before Dexie writes (`save_entity`, `update_entity("story", ...)`); merge `slot_patch` inside `db.transaction("rw", db.stories, ...)` so parallel trio saves cannot clobber each other.

## 19. Prologue Full Trio & Placeholder Handle Replacement (Occurrences: 1)

- **Trigger**: Compiling the round-0 opening prologue or creating/importing entities whose initial name is empty.
- **Wrong Behavior**: Compiling the prologue with `{ USER, FRACTAL }` only (omitting `AI` so `<TASK>` falls back to `"You are AI"`), or leaving `NEW_CHARACTER` / `NEW_FRACTAL` placeholder handles stuck after `entity.name` is finalized and allowing duplicate handles in one prompt.
- **Correct Behavior**: Always pass `{ AI, USER, FRACTAL }` into `resolve_opening_prologue()`; treat `NEW_CHARACTER` / `NEW_FRACTAL` as unset in `normalize_entity_handle()` when a real `fallback_name` exists; re-normalize placeholder handles in `create_entity_with_profile()`; disambiguate any colliding handles deterministically (`HANDLE_2`) in `compile_prompt()` and `build_cast_map()`.
