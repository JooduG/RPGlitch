---
name: audio
description: >-
  Web Audio turn-completion notification chime controller and hardware AudioContext lifecycle in `@media` (`src/media/audio.svelte.js`). Use when modifying `play_sfx`, `AudioEngine` / `Audio`, user-gesture `AudioContext` unlock/teardown, notification chime fetching/caching, or `Console.svelte` audio controls. Do NOT use for interactive animations, easing curves, or View Transitions (use motion), static visual tokens or layouts (use design), turn orchestration (use simulation), or general Svelte 5 component runes (use svelte).
---

# Audio Notification Controller

**Role**: Web Audio Notification Chime & Hardware `AudioContext` Manager  
**Objective**: Manage lazy hardware `AudioContext` lifecycles, master gain, and the turn-completion `"notification"` chime with silent boot defaults and strict Rank 2 media-layer isolation.

## 1. Mandatory Pre-Flight & Reference Map

> **CRITICAL**: Before modifying [audio.svelte.js](../../../src/media/audio.svelte.js) or audio controls in [Console.svelte](../../../src/ui/organisms/Console.svelte), read [PITFALLS.md](./PITFALLS.md) to avoid known regressions.

- [PITFALLS.md](./PITFALLS.md) — Empirical scar tissue covering mute boundaries, node cleanup, and lifecycle quirks.
- [README.md](../../../README.md) — Authoritative media-layer interface and zero-upward-import invariant.
- [audio.svelte.js](../../../src/media/audio.svelte.js) — Implementation of Web Audio lifecycle helpers, `play_sfx`, `play_notification_cue`, `play_tone_cue`, and `AudioEngine` / `Audio`.
- [src/media/index.js](../../../src/media/index.js) — `@media` barrel re-exporting `audio.svelte.js`.
- [audio.test.js](../../../src/media/audio.test.js) — Unit tests covering `play_sfx("notification")`, notifications gate, and `Audio` facade/lifecycle.
- Active Callers: [chrono.svelte.js](../../../src/engine/chrono.svelte.js) (`Audio?.play?.("notification")`), [Console.svelte](../../../src/ui/organisms/Console.svelte) (volume/mute/notification bindings), and [App.svelte](../../../src/App.svelte) (`Audio.destroy()` on unmount & `pagehide`).

## 2. Scope, When to Skip & Exclusivity Boundary

- **Audio Scope**: Lazy `AudioContext` initialization/resume/teardown, user-gesture unlock handling, `play_sfx("notification")`, notification buffer caching with procedural chime fallback, and `AudioEngine` state controls.
- **When to Skip**: Skip this skill for CSS animations/View Transitions, static tokens/layouts, simulation turn logic, or general Svelte 5 UI wrappers.
- **Exclusions**:
  - [motion](../motion/SKILL.md): CSS transitions, animation duration budgets, easing curves, and View Transitions API choreography.
  - [design](../design/SKILL.md): `DESIGN.md` tokens, typography, glassmorphic surfaces, and static component layouts.
  - [simulation](../simulation/SKILL.md): Round/shot turn pipeline and state schemas.
  - [housekeeping](../housekeeping/SKILL.md): Repository verification wrappers and deployment scripts.
  - Global `svelte` skill: General Svelte 5 rune patterns and UI component rules.

## 3. Hardware `AudioContext` & Notification Chime

1. **Lazy Gesture Unlock & Teardown**:
   - `get_audio_context()` instantiates the shared `AudioContext` and connects `master_gain_node` lazily (never at module load time).
   - Module evaluation registers `{ once: true }` unlock listeners on `document` for user gestures.
   - `init_audio_on_gesture()` (`Audio.init()`) resumes a suspended context with a bounded timeout so boot awaits never hang on autoplay-blocked pages.
   - `close_audio_context()` / `Audio.destroy()` tears down the context on unmount and `pagehide` in [App.svelte](../../../src/App.svelte).
2. **Notification Cue (`play_sfx("notification")`)**:
   - Voice/TTS (`VoiceEngine`) and unused SFX presets (`click`, `pop`, `glitch`, `alert`, `subtle_hum`, `default`) have been purged. Only `"notification"` is active.
   - `Audio.play("notification")` checks `Audio.notifications_enabled` before calling `play_sfx("notification")`.
   - `play_notification_cue(context, master_gain, volume)` fetches and caches `DEFAULT_NOTIFICATION_SOUND` as an `AudioBuffer` (with a 60s failure backoff on fetch/decode errors) and falls back to `play_tone_cue()` (`587.33 -> 880 Hz` sine chime, `0.16s`) when offline or unavailable.
   - `cleanup_audio_nodes(source, gain)` clears `source.onended = null` and calls `.disconnect()` on both nodes upon completion to prevent Web Audio leaks.

## 4. State Sovereignty & Silent Boot Matrix

- **Layer Isolation**: `src/media/` imports strictly downward (`@config`, `@definitions`, `@simulation`, `@utils` — never `@data`, `@state`, `@engine`, or `@ui`). Never use `localStorage`.

| Member / Variable             | Boot Default | Reactivity      | Scope / Notes                                                 |
| :---------------------------- | :----------- | :-------------- | :------------------------------------------------------------ |
| `is_muted` (`Audio.is_muted`) | `true`       | Plain `let`     | Gates `play_sfx()` / `master_gain_node`                       |
| `current_master_volume`       | `1.0`        | Plain `let`     | Synced when `Audio.volume` changes                            |
| `Audio.notifications_enabled` | `false`      | `$state(false)` | Bound in `Console.svelte`; gates `Audio.play("notification")` |
| `Audio.volume`                | `1.0`        | `$state(1.0)`   | Clamped `[0, 1]`; updates `master_gain_node`                  |

```javascript
import { Audio } from "@media";

// Enable notifications and play turn-completion chime
Audio.is_muted = false;
Audio.volume = 0.8;
Audio.notifications_enabled = true;
Audio.play("notification");
```

## 5. Universal Guardrails & Gotchas

- **Sensory Independence**: Never couple audio mute/volume to `prefers-reduced-motion` (independent sensory needs).
- **No Audio-Only Status**: Every notification chime must pair with a visible UI state change.
- **Phone-Speaker Band**: Keep procedural fallback tones within `400 Hz–4 kHz` (current `587.33 -> 880 Hz` complies; avoid `< 300 Hz` or `> 5 kHz`).
- **Gotcha — iOS Background Tab Suspend**: Always call `context.resume()` when a suspended context returns to foreground (`visibilitychange` / next gesture) with a bounded timeout (`1500ms`) so playback never deadlocks.
- **Gotcha — Silent Boot Default**: Never auto-unmute on load; keep `is_muted = true` and `notifications_enabled = false`.

## 6. Bright-Line Constraints & Pre-Done Validation Checklist

- **NEVER** construct `AudioContext` at module load time or leave unbounded `resume()` awaits on boot.
- **NEVER** reference purged symbols (`VoiceEngine`, `VOICE_CADENCES`, `get_cadence_rate`, `AudioEffectsEngine`, `KOKORO_VOICES`, `schedule_sfx`, `SFX_TONE_PRESETS`).
- **NEVER** import `@data`, `@engine`, `@state`, or `@ui` inside `src/media/`, or use `localStorage`.
- **ALWAYS** detach `source.onended = null` and `.disconnect()` audio nodes on completion via `cleanup_audio_nodes()`, and call `Audio.destroy()` on teardown.

### Tier 0 — Ship-Blockers

- [ ] [PITFALLS.md](./PITFALLS.md) reviewed; no `AudioContext` created at module load and `Audio.destroy()` remains wired on unmount/`pagehide`.
- [ ] Silent boot defaults (`is_muted = true`, `notifications_enabled = false`) preserved; mute/volume decoupled from `prefers-reduced-motion`.
- [ ] `cleanup_audio_nodes()` clears `onended` and disconnects nodes on completion; visual counterpart exists for any audio cue.
- [ ] `npx vitest run src/media/audio.test.js` passes with `0` errors.

### Tier 1 — Polish

- [ ] Procedural fallback frequencies stay within `400 Hz–4 kHz`.
- [ ] Suspended-context `resume()` guard handles iOS tab-return (`visibilitychange` / gesture) within `1500ms`.
- [ ] Zero references to purged voice/SFX symbols remain.
