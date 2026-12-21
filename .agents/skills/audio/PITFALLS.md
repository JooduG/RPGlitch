# Audio Skill Pitfalls

> Empirical scar tissue for RPGlitch Web Audio notification chimes, hardware `AudioContext` lifecycle, and audio state management. Read this file before modifying `src/media/audio.svelte.js` or UI audio controls.

---

## Pitfall 1: Module-Load `AudioContext` Instantiation or Unbounded `resume()` Awaits (Occurrences: 1)

- **Trigger**: Adding audio initialization logic, boot hooks, or early UI sound cues.
- **Wrong Behavior**: Calling `new AudioContext()` at module evaluation time, awaiting `context.resume()` without a timeout when the browser blocks autoplay, or leaving open contexts behind on teardown.
- **Correct Behavior**: Let `get_audio_context()` construct the shared `AudioContext` lazily on demand, use `init_audio_on_gesture()` (which pairs `["click", "touchstart", "keydown"]` `{ once: true }` unlock listeners with a `1500ms` `Promise.race` timeout so initialization cannot deadlock), and invoke `Audio.destroy()` on unmount and `pagehide` ([App.svelte](../../../src/App.svelte)).

## Pitfall 2: Rank 2 Boundary Violations & Assuming Unmuted Boot (Occurrences: 1)

- **Trigger**: Reading or mutating audio preferences, binding UI toggles, or expecting persisted audio defaults across reloads.
- **Wrong Behavior**: Importing `@data` / Dexie from `src/media/` or assuming master audio / notifications start enabled.
- **Correct Behavior**: Respect Rank 2 media boundaries (`src/media/` imports only `@config`, `@definitions`, `@simulation`, `@utils` — never `@data`, `@state`, `@engine`, or `@ui`). Treat master audio controls as volatile in-memory state booting silent (`is_muted = true`, `Audio.volume = 1.0`, `Audio.notifications_enabled = false`). Track UI reactivity explicitly where needed (as [Console.svelte](../../../src/ui/organisms/Console.svelte) does with `explicitly_muted = $state(true)`).

## Pitfall 3: Leaking Web Audio Nodes After Playback (Occurrences: 1)

- **Trigger**: Adding audio buffer playback or procedural fallback cues in `src/media/audio.svelte.js`.
- **Wrong Behavior**: Leaving `OscillatorNode`, `AudioBufferSourceNode`, or `GainNode` connected after playback ends.
- **Correct Behavior**: Always wire `source.onended = () => cleanup_audio_nodes(source, gain)` so `source.onended = null`, `source.disconnect()`, and `gain.disconnect()` execute on completion.

## Pitfall 4: `Slider.svelte` `oninput` vs `onchange`, Notification Auto-Unmute & Suspended `AudioContext` (Occurrences: 1)

- **Trigger**: Wiring volume sliders or notification toggles in [Console.svelte](../../../src/ui/organisms/Console.svelte), or firing `play_sfx()` right after page load/tab resume.
- **Wrong Behavior**: Binding `oninput` on `<Slider />` (which only emits `onchange`), leaving `Audio.is_muted = true` when the user enables `NOTIFICATIONS`, or calling `osc.start(context.currentTime)` synchronously while `context.state === "suspended"`.
- **Correct Behavior**: Use `onchange` on `<Slider />` to clear `explicitly_muted` / `Audio.is_muted`, unmute master SFX when `NOTIFICATIONS` is enabled from a muted state, and call `context.resume()` when `context.state === "suspended"` without queuing suspended bursts.
