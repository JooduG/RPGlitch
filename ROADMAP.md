# RPGlitch - Roadmap (Future Delta)

> **Temporal Mirror Rule**: This document tracks **only unbuilt work** (the delta between [README.md](./README.md) and the target product). Completed work moves to [CHANGELOG.md](./CHANGELOG.md).

---

## Next Up

1. _(Done 2026-12-27 — Batch 3)_: Audio `visibilitychange` resume, `proofreader.js` unclosed hidden-bracket guard, `Storymode` floating Jump-to-latest pill, `Slider` `grab`/`grabbing` + `Console` `tabular-nums` volume readout & width-locked `Rewinding…` button, `ChatBubble` `max-w-[65ch]`, `Profile` `cursor-zoom-in` & cleanup, `EntityCard` `--color-chalk`, `StoryCard` `border-transparent` cleanup, `CardHover` Stage exception doc, and 8 new static rules in `audit-design.js` (plus `SUB_16PX_FONT` global `1rem`/`16px` floor & `18px` prose scale).
2. _(Done 2026-12-27 — Batch 2)_: Unconditional `16px` inputs (`TextField` textarea, `Dropdown` search, `Profile` handle) + `@media (pointer: coarse)` backup in `DESIGN.md`, `button { touch-action: manipulation; }`, `24×24px` `Button`/`HistoryBtn` floor + transparent `44×44px` `.touch-target-coarse::after`, `overscroll-y-contain` on `ScrollArea`, `rAF`-throttled `visualViewport` keyboard lift on `Console`, removed no-op `oncontextmenu` hijacks (`EntityCard`, `ChatBubble`), IME/AltGr shortcut guards, `group-focus-visible`/`group-has-focus-visible`, and always-visible touch `ChatBubble` gutter actions.
3. _(Done 2026-12-27 — Batch 1)_: Confirm `Dialog` safety (`AlertDialog.Cancel` initial focus on Keep, disabled backdrop/Enter confirm on `type="confirm"`, solid danger-red confirm button, verb-noun labels), `Storymode` `role="log"` + Tier 2 confirm-only delete (removed 5s timed Undo banner, `TIMING_MS.INTERACTION`, and `@keyframes undo-countdown-shrink`), and partial streamed prose preservation on abort in `chrono.svelte.js` (`run_turn`, `continue_turn`, `generate_opening`).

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

Operator input:

1. approved
2. So the original thinking here was like if the user had a specific beginning in mind to the story that this text field was like supposed to sort of overwrite the llm-generated beginning with whatever the user put in that text field so that the story started exactly how the user wanted it to start. What do you think, should we re-implement this like in the fractal character prompt or something? Or just double down on the fractal prologue and purge this?
3. purge the stuff but not audiowing, we're implementing tts and call and all that at some point, all I know is that whatever we had isn't good enough so it's fine to purge it
4. ehm, sure?
5. ehm.. don't know what this means, you decide
6. sure?
7. I literary don't lmpw shit about tests, I leave this entirely to you
8. I don't know what this means but I want to make the decision here, ui is important to me..
9. I don't care, fuck readability do whatever is the best?
10. Well I fucking hate abbreviations so whatever is using the full word "error" is the correct one
11. Trim trim trim
