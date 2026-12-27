# RPGlitch - Roadmap (Future Delta)

> **Temporal Mirror Rule**: This document tracks **only unbuilt work** (the delta between [README.md](./README.md) and the target product). Completed work moves to [CHANGELOG.md](./CHANGELOG.md).

---

## Next Up

- **VisualWing `sync_modifiers()` fold-or-keep (pending decision)**: `records.js` normalization already guarantees complete `modifiers` on every load/import/birth path; `VisualWing.svelte`'s `sync_modifiers()` is duplicate defence except the seed `0 → null` rule. Either fold that one rule into `records.js` and delete the function (with test), or keep it as-is (14 lines, zero risk).

---

## Parking Lot

- **Voice / TTS Mode (`AudioWing.svelte`)**: Keep orphaned `src/ui/organisms/AudioWing.svelte` parked until TTS and call/voice mode are designed and wired.
- **Dedicated Mobile Responsiveness Pass**: Full `< 48rem` / `320px` viewport layout audit and touch ergonomics pass across `Storyboard`, `Storymode`, `Profile`, and `CardHand`.
