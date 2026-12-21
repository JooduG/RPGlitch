# RPGlitch - Roadmap (Future Delta)

> **Temporal Mirror Rule**: This document tracks **only unbuilt work** (the delta between [README.md](./README.md) and the target product). Completed work moves to [CHANGELOG.md](./CHANGELOG.md).

---

## Next Up

- **High-Confidence Big Refactors (Queued for Dedicated Turns)**:
  1. `src/engine/chrono.svelte.js` — split into Rank 4 siblings (`vectors.js`, `caretaker.js`), consolidate triple-redundant stream/loading/round cleanup, and evaluate extracting a shared beat-runner skeleton between `generate_opening` and `generate_closing`.
  2. `src/media/motion.svelte.js` + `src/App.svelte` + `src/ui/atoms/Typewriter.svelte` — remove dead `motion.intensity` (always `1.0`), remove vestigial `update_card_scrub` / `clear_card_location` + `Storymode.svelte` scroll-rAF loop, and extract duplicated `CardHand` / `Storyboard` transition freeze/restore choreography into a shared `motion.svelte.js` helper.
  3. `src/ui/Profile.svelte` — move pure helpers into `Profile.svelte.js` (`setImage` → `set_image`) and split sticky footer / temporal grid.
  4. `src/ui/organisms/Console.svelte` — extract composer queue, ghostwrite abort lifecycle, and story actions into `Console.svelte.js`.
  5. `src/ui/organisms/ImagePreview.svelte.js` — replace getter side-effect `schedule_story_reset()` microtask hack with an `$effect` in `ImagePreview.svelte`.
  6. `src/state/interface.svelte.js` + `src/App.svelte` + `src/ui/Storyboard.svelte.js` — unify duplicate `app.begin_flight_claimed` and `storyboard.begin_flight_started` flags.
  7. `src/simulation/prompts.js` — extract shared quadrant formatting between `render_entity_character` and `build_world_blocks`, gated by a byte-identical prompt-diff test to guarantee KV-cache prefix stability.

---

## Parking Lot

- **Audit Items Needing Operator Input**:
  1. **Latent bug — `run_mock` in live Perchance**: `chrono.svelte.js` passes `is_mock: true`, but `transport.js` never reads it (sends empty prompt `""` to live LLM). Wire `options.is_mock` in `transport.js` or remove `run_mock`.
  2. **Unwired UI input — `app.prologue`**: `Console.svelte` binds "Optional Prologue Instructions" to `app.prologue`, never read by `engine/` or `simulation/`. Wire into prologue prompt compilation or delete.
  3. **Voice/Audio placeholders — `app.settings.call_mode` & orphaned `AudioWing.svelte`**: `ContextMenu.svelte` toggles `call_mode` (0 readers) and `AudioWing.svelte` is unmounted/unexported. Keep for voice mode or purge per P4.
  4. **P4 alias — `parse_think_block().content`**: `intake-editor.js` returns `{ think, prose, content }` where `content === prose` (2 callers read `.content`, 4 read `.prose`). Unify on `.prose`.
  5. **Speculative transport options & model quirk**: `transport.js` `onToken` / `stopSequences` (0 prod callers) and `intake-editor.js` `MODEL_ARTIFACT_PATTERNS` (`Mattis. Archetypes`). Keep or prune.
  6. **`get_perchance_meta()` plugin resolution** (`src/utils/text.js`): checks `window.generateText` directly instead of `resolve_perchance_plugin("generateText")` from `dom.js`. Switch to `resolve_perchance_plugin`.
  7. **Test-only exports (~22 seams)**: `BLOCK_LEVEL_TAGS`, `NOISE_SELECTORS`, `decode_html_entities` (`html.js`), `validate_url` (`ingestion.js`), `FALLBACK_LABELS` (`macros.js`), `resolve_log_entity_id` (`story-library.js`), `play_sfx` / `Audio.init()` (`audio.svelte.js`), `rank_memories` (`retrieval.js`), `create_embedder` (`embedder.svelte.js`), transport seams, and the three `*Store` classes. Keep exported for granular unit tests or un-export and test via public callers.
  8. **UI micro-components & speculative props**: inline single-caller `UndoToast.svelte` / `DevWing.svelte`, prune unused props on `Slider.svelte` / `Typewriter.svelte`, and check whether `VisualWing.svelte`'s `sync_modifiers()` can be dropped.
  9. **1-line state setters**: `execution.svelte.js` (`set_loading`, `set_intent_active`, `lock`) and `interface.svelte.js` (`open_card_hand`, `close_card_hand`). Keep for readability or inline.
  10. **`err.message` vs `first_line_error()` standardization**: 7 user-facing sites show raw `err.message` instead of the existing `first_line_error()` helper in `@utils`. Standardize?
  11. **`console.info` success logs** (`main.js`, `chrono.svelte.js`, `CardHand.svelte`): keep as intentional runtime telemetry or trim to `warn`/`error` only?
