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
- **Wrong Behavior**: Passing raw `non_physical` bracketed state (e.g., `fractal.eternal.non_physical` in `<REALITY>`, `future` in `<TRAJECTORY>`, or `eternal.non_physical` / `present.non_physical`) without `format_tagged_fields`, harvesting incoming `RelationalGraph` edges with `perspective = "owner"` outside `dev_mode`, or leaking `INVENTORY`/`STASH` into image prompts.
- **Correct Behavior**: Route **all** `physical`, `non_physical`, `<REALITY>`, and `<TRAJECTORY>` state in `compile_prompt()` through `format_tagged_fields(text, { see_hidden, is_counterpart })`, pass `perspective = app.settings.dev_mode ? "omniscient" : "other"` for incoming `RelationalGraph` edges, and let `PURPOSE_CORES.VISUALIZER` enforce `see_hidden: "none"` + `strip_inventory: true` through `format_tagged_fields()`.

## 4. Stale `src/intelligence/` or `PAST_VECTOR_CAP` References (Occurrences: 3)

- **Trigger**: Reading older docs or writing new simulation tests/modules.
- **Wrong Behavior**: Importing from eradicated `src/intelligence/*` paths, or assuming `PAST_VECTOR_CAP = 20`.
- **Correct Behavior**: Use `src/engine/` (`chrono.svelte.js`, `lifecycle.js`, `steps.js`, `transport.js`, `turns.js`), `src/simulation/` (`brackets.js`, `dynamics.js`, `history.js`, `llm-output.js`, `prompts.js`, `retrieval.js`), `src/state/` (`execution.svelte.js`, `interface.svelte.js`, `session.svelte.js`), and `FIELD_FLOORS` from `src/config.js`.

## 5. Value-Referenced `[KEY: ... @TARGET ...]` & `<MEMORIES>` Key Preservation (Occurrences: 1)

- **Trigger**: Authoring relationship brackets, Caretaker prompt instructions, or `<MEMORIES>` rendering in `src/simulation/prompts.js` and `src/simulation/brackets.js`.
- **Wrong Behavior**: Requiring `[@TARGET: ...]` as the bracket key (LLMs naturally emit `[GOAL: ... @TARGET ...]` and key-based entries clobber multiple facets toward the same target) or rendering `m.text` alone in `<MEMORIES>` (drops `m.key`).
- **Correct Behavior**: Use value-referenced `[KEY: ... @TARGET ... | flags]`, inject active-cast `@HANDLE` slugs into `PURPOSE_CORES.CARETAKER`, and render `[${m.key}: ${m.text}]` in `<MEMORIES>`.

## 6. `normalize_entity()` Strips `dynamics_baseline` Before Gravity Stepping (Occurrences: 1)

- **Trigger**: Building transient turn copies with `normalize_entity()` in `src/engine/turns.js` before calling `step_dynamics()`.
- **Wrong Behavior**: Passing raw `normalize_entity(source)` output to `step_dynamics()`, which drops `dynamics_baseline` and silently defaults every axis baseline to `50`.
- **Correct Behavior**: Copy `source.dynamics_baseline` onto the transient normalized entity (e.g., via `clone_entity_for_turn()`) before `step_dynamics()` runs.

## 7. Prologue Fractal Identity & Opening Turn Duplication (Occurrences: 1)

- **Trigger**: Editing `generate_opening()` (`src/engine/lifecycle.js`) or `run_turn()` (`src/engine/turns.js`).
- **Wrong Behavior**: Passing `AI: fractal_quadrant` into `compile_prompt()` during the prologue (which anthropomorphizes the Fractal as `<MAIN_CHARACTER>` and duplicates `<TRAJECTORY>`/`<MEMORIES>`), or passing `prologue_text` into `run_turn()` as a `user` message.
- **Correct Behavior**: Omit `AI` in `generate_opening()` (`entities: { USER: user_quadrant, FRACTAL: fractal_quadrant }`) and call `run_turn("", { is_opening_turn: true })` without pushing a `user` history entry.

## 8. VisualWing `is_draft` Leak & Storymode Image-Refine Routing (Occurrences: 1)

- **Trigger**: Editing `refine_image_prompt()` (`src/engine/scenography.js`), `VisualWing.svelte`, `ContextMenu.svelte`, or `ImagePreview.svelte.js`.
- **Wrong Behavior**: Sending entity blocks or `wing_visual_style` during `VisualWing` Refine (duplicates Fetch traits and overrides user edits), omitting `image_negative_prompt` so the Visualizer refines negatives blind, forwarding `subject` (`"fractal"`) instead of `target_mode` (`"story"`) on `"Generate Story Image"` (strips both characters), or passing `explicit_style = null` in `ImagePreview` regeneration.
- **Correct Behavior**: Run `VisualWing` Refine with `{ is_draft: true, negative_prompt }` (`<SYSTEM>` + `<TASK>` only, strictly from the two text fields). Keep Storymode/`ImagePreview` `is_draft: false` with `session.active_fractal` as character background, `session.active_story.visual_style`, and deduplicated `default + style` negatives passed via `image_negative_prompt` and re-merged via `merge_negative_terms()`.

## 9. Dropped `rule.directive` & Orphaned Suppression Guards in `DYNAMICS_RULES` (Occurrences: 1)

- **Trigger**: Editing `DYNAMICS_RULES` (`src/definitions/dynamics-registry.js`) or `evaluate_dynamics_directives()` (`src/simulation/dynamics.js`).
- **Wrong Behavior**: Pushing `{ id: rule.id }` without `text: rule.directive` (leaving all directive prose unread) or deleting a compound rule without removing its mutual-exclusion guards from constituent baselines (creating silent dead zones where neither baseline fires).
- **Correct Behavior**: Emit `{ id: rule.id, text: rule.directive }` into `<SCENARIO_DIRECTIVES>`, and keep baseline suppression guards strictly matched to live Paradox Compounds (`DEVOTION`, `TENSION`, `SOLACE`, `SUPPRESSED`, `GLIDING`, `STERILE`).

## 10. Truthy `default_tier` Short-Circuiting Optical Tier Bias (Occurrences: 1)

- **Trigger**: Modifying `resolve_image_trigger()` in `src/simulation/dynamics.js`.
- **Wrong Behavior**: Returning a truthy `default_tier` (`"story_scene"`) on displacement-only triggers, which short-circuits `band_tier || biased_character_tier || IMAGE_POLICY.DEFAULT_TIER` and silently disables `camera_note` / high-dynamics character-portrait biasing.
- **Correct Behavior**: Return `null` for `band_tier` on displacement-only triggers so `biased_character_tier` is evaluated before falling back to `IMAGE_POLICY.DEFAULT_TIER`.

## 11. Double-Styling & Prompt Logic Leaking into `@media/image-generation.js` (Occurrences: 1)

- **Trigger**: Modifying image generation flows in `src/engine/lifecycle.js`, `src/engine/turns.js`, or `src/media/image-generation.js`.
- **Wrong Behavior**: Injecting `visual_style` tokens or `negative_prompt` inside `@media/image-generation.js` after `refine_image_prompt()` already ran (double-applying raw + LLM-processed styles), or forwarding `guidanceScale` instead of using the Perchance plugin default.
- **Correct Behavior**: Keep `src/media/image-generation.js` a pure transport pipe (`{ prompt, negative_prompt, resolution, seed } -> { image_url, seed }` with `sanitize_visual_text()` at the Perchance boundary). Route all styled images through `refine_image_prompt()` -> `visual_engine.generate()`, and route all story images (manual, prologue, background beats) through `capture_story_image()`.

## 12. Bypassing `session` Dynamics Setters on Story Hydration (Occurrences: 1)

- **Trigger**: Hydrating or updating dynamics in `src/state/session.svelte.js`.
- **Wrong Behavior**: Writing directly to `this.#ai_dynamics` / `this.#fractal_dynamics` during `hydrate_story()`, leaving `active_ai.dynamics` / `active_fractal.dynamics` stale until the next turn.
- **Correct Behavior**: Assign via `this.ai_dynamics = ...` / `this.fractal_dynamics = ...` setters so both the private state field and the active entity stay synchronized atomically.

## 13. Stripping `sim-check.test.js` Core Markers During Prompt Compaction (Occurrences: 1)

- **Trigger**: Compacting or deslopping prose inside `PURPOSE_CORES` or `render_thinking_mode()` in `src/simulation/prompts.js`.
- **Wrong Behavior**: Dropping literal contract phrases (such as `"thinking process"` in `CHARACTER`) without checking `check_core_markers()` in `.agents/skills/simulation/scripts/sim-check.test.js`.
- **Correct Behavior**: Preserve all core-specific markers checked by `sim-check.test.js` (or update both intentionally) and run `npm run agent:test:simulation` immediately after any `prompts.js` edit.

## 14. Queued Background LLM Timeouts (`TIMING_MS.STEP` vs `TIMING_MS.CEILING`) & Deterministic Parse Retries (Occurrences: 1)

- **Trigger**: Adding timeouts around `priority: "background"` LLM calls (`refine_image_prompt`, `run_image_prompt_step`) queued on `enqueue_llm_job`, or configuring `run_json_step({ retry: true })`.
- **Wrong Behavior**: Using `TIMING_MS.STEP` (30s) outside the single-flight LLM gate (queue wait behind `CARETAKER` ~13s + generation ~17–20s aborts valid JSON mid-stream via `stopStream()`), or retrying non-empty unparseable responses (burning another 10–30s on deterministic parse failures).
- **Correct Behavior**: Use `TIMING_MS.CEILING` (120s) for queued background LLM calls, and restrict `run_json_step()` retries strictly to transport errors or empty/whitespace-only responses.

## 15. Raw-at-Rest Persistence vs. `<RECENT>` Detox Feedback (Occurrences: 1)

- **Trigger**: Fixing AI cliché feedback loops in `src/engine/turns.js` or `src/simulation/prompts.js`.
- **Wrong Behavior**: Calling `clean_generated_prose()` in `src/engine/` or `src/data/` before saving to IndexedDB (violates the raw-at-rest contract test in `llm-output.test.js`), or feeding un-detoxed AI prose back into `<RECENT>`.
- **Correct Behavior**: Persist raw model prose in IndexedDB; apply `clean_generated_prose()` to non-user `<ROUND>` entries at prompt-compile time inside `src/simulation/prompts.js` (Rank 1).

## 16. Model Vendor Name Bleed-Through in Canon, Comments, or Filenames (Occurrences: 1)

- **Trigger**: Documenting `<think>` mode prompts or archiving external prompt-engineering research in `.agents/skills/architect-blueprint/references/`.
- **Wrong Behavior**: Leaving third-party model vendor names (e.g., `deepseek`) in JSDoc comments, skill indexes, or reference filenames, where they bleed into agent context and terminology.
- **Correct Behavior**: Use model-agnostic domain terminology (`thinking-modes.md`, "structured `<think>` mode directives") across all code comments, filenames, and skill docs.

## 17. Unclosed XML Tag Names Inside `PURPOSE_CORES` Directives (Occurrences: 1)

- **Trigger**: Authoring or editing prose directives inside `PURPOSE_CORES.*.task_block` in `src/simulation/prompts.js` that reference XML tags (e.g., `<ROUND>`, `<MEMORIES>`).
- **Wrong Behavior**: Writing literal angle-bracketed tag names like `` `<ROUND>` `` inside `<TASK>`, which causes the XML envelope balance verifier in `prompts.test.js` and `sim-check.test.js` to flag an unclosed tag.
- **Correct Behavior**: Refer to XML tag names in prose directives without angle brackets (e.g., `` `ROUND` ``), reserving `<TAG>...</TAG>` strictly for balanced XML blocks.

## 18. Conflating "Turn" / History Entry Count with "Round" (Occurrences: 1)

- **Trigger**: Designing or slicing history windows (`MIN_RECENT_ROUNDS`, Caretaker cutoffs, or `<RECENT>` floors) in `src/simulation/history.js` or `src/simulation/prompts.js`.
- **Wrong Behavior**: Treating `history.length` or `history.slice(-N)` as a round count. A **turn** produces an individual message/entry; a **round** spans all turns/entries until ended by the user sending a message.
- **Correct Behavior**: Group or filter by `entry.round` (e.g., `entry.round > current_round - CONTEXT_BUDGET.MIN_RECENT_ROUNDS`) whenever enforcing a round-based floor or cutoff.

## 19. Bracketed `negative_prompt` Prefix Leaks & Dropped Named Style Anchors (Occurrences: 1)

- **Trigger**: Editing `src/definitions/visual-styles.js`, `sanitize_visual_text()` (`src/simulation/intake-editor.js`), or `PURPOSE_CORES.VISUALIZER` (`src/simulation/prompts.js`).
- **Wrong Behavior**: Wrapping `VISUAL_STYLES.*.negative_prompt` in `[KEY: value]` brackets (stripping `[`/`]` leaks literal `ARTIFACTS:` / `ANATOMY:` prefixes into diffusion), or letting the Visualizer's "Skip buzzwords" rule paraphrase named style/studio/artist anchors (e.g., `"Pixar"`, `"Studio Ghibli"`, `"Classic Walt Disney"`) out of the refined prompt.
- **Correct Behavior**: Keep `VISUAL_STYLES.*.negative_prompt` as flat, deterministic comma-separated tokens, strip `[A-Z][A-Z0-9_]*:\s*` prefixes in `sanitize_visual_text()`, and instruct `PURPOSE_CORES.VISUALIZER` to preserve named styles, studios, and artists from the brief verbatim.

## 20. Leaking Raw UUID `entity.id` into Prompt XML Tags (Occurrences: 1)

- **Trigger**: Editing entity XML rendering in `src/simulation/prompts.js` (`render_entity_character`, `<SCENARIO>`).
- **Wrong Behavior**: Emitting `id="${entity.id}"` on `<MAIN_CHARACTER>`, `<COUNTERPART>`, or `<SCENARIO>`, which leaks opaque backend UUIDs into the LLM prompt instead of `@HANDLE` slugs.
- **Correct Behavior**: Emit `handle="${entity.handle || tag_name}"` (and `handle="${fractal.handle || "FRACTAL"}"`) so prompt XML aligns with `@HANDLE` tokens.
