# RPGlitch - Roadmap (Future Delta)

> **Temporal Mirror Rule**: This document tracks **only unbuilt work** (the delta between [README.md](./README.md) and the target product). Completed work moves to [CHANGELOG.md](./CHANGELOG.md).

---

## Next Up

- **High-Confidence Big Refactors (Queued for Dedicated Turns)**:
  1. `src/engine/chrono.svelte.js` — split into Rank 4 siblings (`vectors.js`, `caretaker.js`) and consolidate triple-redundant stream/loading/round cleanup.
  2. `src/media/motion.svelte.js` + `src/App.svelte` + `src/ui/atoms/Typewriter.svelte` — remove dead `motion.intensity` (always `1.0`) and vestigial `update_card_scrub` / `clear_card_location` + `Storymode.svelte` scroll-rAF loop.
  3. `src/ui/Profile.svelte` — move pure helpers into `Profile.svelte.js` (`setImage` → `set_image`) and split sticky footer / temporal grid.
  4. `src/ui/organisms/Console.svelte` — extract composer queue, ghostwrite abort lifecycle, and story actions into `Console.svelte.js`.
  5. `src/ui/organisms/ImagePreview.svelte.js` — replace getter side-effect `schedule_story_reset()` microtask hack with an `$effect` in `ImagePreview.svelte`.
  6. `src/state/interface.svelte.js` + `src/App.svelte` + `src/ui/Storyboard.svelte.js` — unify duplicate `app.begin_flight_claimed` and `storyboard.begin_flight_started` flags.

---

## Parking Lot

_No parked items._
