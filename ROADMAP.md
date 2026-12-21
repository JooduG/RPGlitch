# RPGlitch - Roadmap (Future Delta)

> **Temporal Mirror Rule**: This document tracks **only unbuilt work** (the delta between [README.md](./README.md) and the target product). Completed work moves to [CHANGELOG.md](./CHANGELOG.md).

---

## Next Up

_None currently queued — see Parking Lot below._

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
