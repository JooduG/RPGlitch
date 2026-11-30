# RPGlitch - Roadmap (Future Delta)

> **Temporal Mirror Rule**: This document tracks **only unbuilt work** (the delta between [README.md](./README.md) and the target product). Completed work moves to [CHANGELOG.md](./CHANGELOG.md).

---

## Next Up

- **Phase 2 UI Monolith Decomposition** (`src/ui/organisms/ChatBubble.svelte`, `src/ui/Storyboard.svelte`, `src/ui/Profile.svelte`, `src/ui/organisms/Console.svelte`, `src/ui/Storymode.svelte`): Extract focused flat organisms from the five remaining large UI views/organisms cleanly on top of the 4-tier Atomic Design architecture.

---

## Parking Lot

- **Primary Cast Compression & POV Isolation** (`src/simulation/prompts.js`): Compress inactive/secondary cast blocks dynamically when approaching token/character budgets, and enforce strict POV isolation in compiled prompts.
- **User-Sovereignty Output Boundary** (`src/simulation/prompts.js`): Reinforce the hard constraint against speaking, acting, or thinking on behalf of the user persona.
- **Single-Word Slug Enforcement** (`src/data/records.js`, `src/data/entity-repository.js`): Enforce strict single-word slug regex validation for entity IDs at creation/normalization.
- **Settled-Fact Hallucination Guard** (`src/simulation/prompts.js`): When high Chaos/Entropy (`>= 75`) triggers `■■■` block glyphs, instruct the model to acknowledge uncertainty rather than invent verbatim dialogue.
- **Prompt Atom Compaction** (`src/simulation/prompts.js`): Trim repetitive scene directives and `<THINK>` boilerplate to reclaim ~100 tokens/shot.
- **Slash-Command Directing Bar** (`src/ui/organisms/Console.svelte`): Add `/ooc`, `/time`, and `/mood` quick directives to the message composer.
- **Persistent Story Image Archive** (`src/ui/Storymode.svelte`, `src/media/image-generation.js`): Add a story-scoped gallery modal for browsing generated story beats.
- **Inline Console Undo** (`src/ui/organisms/Console.svelte`): Fold `UndoToast` deletion countdowns into `Console.svelte`.
- **Feed DOM Virtualization** (`src/ui/Storymode.svelte`): Window `visible_feed` for 100+ turn sessions.
- **Live Perchance A/B Harness**: Interactive prompt benchmarking against live Perchance endpoints.
- **Narrative Slop & Macro-Shape Post-Processing** (`src/simulation/llm-output.js`): Wire prose slop linting, somatic-marker capping, and macro-shape auditing into the turn output pipeline / DevWing QA.
