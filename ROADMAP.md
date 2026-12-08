# RPGlitch - Roadmap (Future Delta)

> **Temporal Mirror Rule**: This document tracks **only unbuilt work** (the delta between [README.md](./README.md) and the target product). Completed work moves to [CHANGELOG.md](./CHANGELOG.md).

---

## Next Up

_No committed active items - pull the next slice from Parking Lot._

---

## Parking Lot

- **Primary Cast Compression & POV Isolation** (`src/simulation/prompts.js`): Compress inactive/secondary cast blocks dynamically when approaching token/character budgets, and enforce strict POV isolation in compiled prompts.
- **Settled-Fact Hallucination Guard** (`src/simulation/prompts.js`): When high Chaos/Entropy (`>= 75`) triggers `■■■` block glyphs, instruct the model to acknowledge uncertainty rather than invent verbatim dialogue.
- **Slash-Command Directing Bar** (`src/ui/organisms/Console.svelte`): Add `/ooc`, `/time`, and `/mood` quick directives to the message composer.
- **Persistent Story Image Archive** (`src/ui/Storymode.svelte`, `src/media/image-generation.js`): Add a story-scoped gallery modal for browsing generated story beats.
- **Inline Console Undo** (`src/ui/organisms/Console.svelte`): Fold `UndoToast` deletion countdowns into `Console.svelte`.
- **Feed DOM Virtualization** (`src/ui/Storymode.svelte`): Window `visible_feed` for 100+ turn sessions.
- **Live Perchance A/B Harness**: Interactive prompt benchmarking against live Perchance endpoints.
- **Narrative Slop & Macro-Shape Post-Processing** (`src/simulation/llm-output.js`): Wire prose slop linting, somatic-marker capping, and macro-shape auditing into the turn output pipeline / DevWing QA.
- **Fractal Future Objective / Epilogue Trigger Mechanics** (`src/engine/turns.js`, `src/simulation/prompts.js`): Treat the active Fractal's `future` trajectory as the story's macro win/loss objective, emitting `"EPILOGUE_CONCLUDED"` or `"EPILOGUE_COLLAPSED"`.
- **Caretaker Active-Cast Scope Lockdown** (`src/engine/lifecycle.js`, `src/engine/turns.js`): Restrict background Turn 3 Caretaker consolidation strictly to entities present in the active story cast (`ai_id`, `user_id`, `fractal_id`, `npc_ids`).
- **Director Dynamics Applied Before Character Turn** (`src/engine/steps.js`, `src/engine/turns.js`): Apply Director `dynamics_deltas` before compiling the `CHARACTER` prompt so `<SCENARIO_DIRECTIVES>` reflects the active turn's deltas rather than lagging by one round.
- **Detox Persistence & Regex Bug Fixes** (`src/engine/turns.js`, `src/simulation/llm-output.js`): Persist detoxed prose so raw clichés do not feed back into `<RECENT>`, and fix destructive em-dash/en-dash replacement and present-tense-breaking `"It was"` antithesis rewrites.
- **Per-Entity Caretaken Tracking & Safe `<RECENT>` Eviction** (`src/engine/turns.js`, `src/simulation/history.js`, `src/simulation/prompts.js`): Track per-entity Caretaker completion per round so rounds older than `N` turns that have been consolidated for all 3 entities can drop from `<RECENT>` cleanly without a separate summarizer call.
- **Bracket-Safe Field Truncation** (`src/simulation/brackets.js`): Replace raw `substring()` `FIELD_CAP` slicing in `apply_tagged_field_deltas()` with whole-entry eviction (respecting `is_origin` and `| w:1-10` weights) so `[KEY: value]` brackets are never chopped mid-token.
- **Dynamic Perchance Token Budgeting (`idealMaxContextTokens`)** (`src/utils/text.js`, `src/simulation/prompts.js`, `src/simulation/retrieval.js`): Read `idealMaxContextTokens` from Perchance's `getMetaObject()` alongside existing `count_tokens()` to automatically scale `<RECENT>` and `<MEMORIES>` budgets instead of relying on hardcoded char/round caps.
- **KV-Cache-Stable Prompt Prefix & `<RECENT>` Precedence** (`src/simulation/prompts.js`): Move per-core `identity`, `identity_text`, `Spoken Dialogue`, and `Notation & Choice` into `<TASK>` for within-round KV-prefix sharing (`DIRECTOR` → `CHARACTER` → `CARETAKER`); merge shared `<PROTOCOLS>` (`Physical Grounding`, `Narrative Momentum`, `Prose Discipline`, `Data Sanitization`, plus `<RECENT>` supersedes stale `<CHARACTERS>`/`<SCENARIO>` brackets) into the top constitution block for all cores.
