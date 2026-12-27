# RPGlitch System Blueprint

> **A Simulation-Driven AI Roleplay Engine** _State is Truth. The User is the Protagonist; the Engine is the Physics._

RPGlitch is an offline-capable, local-first web application for deep, stateful AI roleplay simulation. Compiled as a single-file portable bundle via Vite 8 (`vite-plugin-singlefile` and `perchanceBase64Vault` in [vite.config.js](./vite.config.js)), it decouples physical and psychological state truth from narrative prose.

- **Visual & Sensory Tokens**: [DESIGN.md](./DESIGN.md)
- **Security & Threat Defense**: [SECURITY.md](./SECURITY.md)
- **Future Engineering & Sprints**: [ROADMAP.md](./ROADMAP.md)
- **Release History**: [CHANGELOG.md](./CHANGELOG.md)

## System Overview

Imports flow strictly downward across a 6-Rank DAG verified by `npm run audit:aislop` ([.aislop/rules.yml](./.aislop/rules.yml)).

```mermaid
flowchart TD
    Root["src/ (Bootstrap, Shell & Config)"]
    UI["src/ui/ (Rank 5: Views, Organisms, Molecules & Atoms)"]
    Engine["src/engine/ (Rank 4: ChronoEngine, Turns, Scenography, Lifecycle & Transport)"]
    State["src/state/ (Rank 3: Session, Execution & Interface Stores)"]
    Data["src/data/ (Rank 2: Dexie DB, Records & Codecs)"]
    Media["src/media/ (Rank 2: Audio, Motion, Embedder & Visuals)"]
    Sim["src/simulation/ (Rank 1: Brackets, Physics, Intake, Proofreader, Prompts & RAG)"]
    Defs["src/definitions/ (Rank 0: Taxonomy, Styles & Premades)"]
    Utils["src/utils/ (Rank 0: Tokens, Math, Text, Macros, Ingestion, DOM, Actions & Async)"]
    Config["src/config.js (Frozen Constants Leaf)"]

    Root --> UI
    UI --> Engine
    Engine --> State
    State --> Data
    State --> Media
    Data --> Sim
    Media --> Sim
    Sim --> Defs
    Sim --> Utils
    Defs --> Config
    Utils --> Config
```

### Core Technologies

- **UI & Reactivity**: **Svelte 5 Runes** (`$state()`, `$derived()`, `$effect()`, `{@render ...}` snippets, `SvelteSet`). Legacy stores (`writable`, `readable`) and `$:` are forbidden.
- **Persistence Engine**: **Dexie.js 4 (IndexedDB)** (`"rpglitch"`, schema `version(6)`) for `entities` (with `handle` index), `stories`, `simulation_log`, `kv_settings`, and `memory_vectors` in [src/data/db.js](./src/data/db.js). `localStorage` is forbidden.
- **Audio & Sensory Output**: Web Audio turn-completion notification chime controller (`Audio` / `play_sfx`) in [src/media/audio.svelte.js](./src/media/audio.svelte.js), paired with reduced-motion-aware physics in [src/media/motion.svelte.js](./src/media/motion.svelte.js).
- **Single-File Bundle Ceiling**: Production builds via [vite.config.js](./vite.config.js) package into `index.html` (`<= 4.00 MB`).

## Entry Points, Shell & Configuration (`src/`)

- [src/main.js](./src/main.js): Composition root exposing `app_bootstrap` (`{ async init() }`) and test-only `reset_bootstrap_guard()`. Hardens environment (`install_environment_hardening`), ensures theme tokens (`ensure_theme_tokens`), awaits `seed_premades()`, hydrates stores/audio/entities, and mounts `<App />`.
- [src/App.svelte](./src/App.svelte): Root Svelte 5 shell hosting the backdrop, `<ImagePreview />`, 12-column stage (`<Storyboard />` or `<Storymode />`), persistent `<footer>` `<Console />`, `<Profile />`, `<Tooltip />`, and `<LayoutGrid />`.
- [src/config.js](./src/config.js): Zero-dependency frozen constants leaf exporting `TIMING_MS`, `PATIENCE_POLICY`, `LENGTH_THRESHOLDS`, `EMOTIONAL_WEIGHT`, `CONTEXT_BUDGET`, `IMAGE_POLICY`, and `ROLES`.
- [main.pjs](./main.pjs) & [src/index.html](./src/index.html): Perchance generator metadata and `data-no-vault` `capturePlugins()` polling (`generate_text`, `generate_image`, `fetch_web`).
- **Tooling**: [package.json](./package.json), [vite.config.js](./vite.config.js), [vitest.config.js](./vitest.config.js), [eslint.config.js](./eslint.config.js), [.markdownlint-cli2.mjs](./.markdownlint-cli2.mjs), and [tsconfig.json](./tsconfig.json).

## Subsystem Contracts (Rank 5 -> Rank 0)

### Rank 5 - Presentation (`src/ui/`)

Strict 4-tier downward UI hierarchy: `@ui` views -> `@organisms` -> `@molecules` -> `@atoms`. Raw `bits-ui` primitives remain encapsulated inside `@atoms` and `@molecules`.

- **Views (`@ui`, [src/ui/index.js](./src/ui/index.js))**: Exports `Profile` (`Profile.svelte.js`), `Storyboard`, `storyboard` (`StoryboardController`, `deck_geometry`, `claimed_entity_lock`), `Storymode`, and re-exports `Console`.
- **Organisms (`@organisms`, [src/ui/organisms/index.js](./src/ui/organisms/index.js))**: Exports `CardHand`, `ChatBubble`, `Console`, `DevBubble`, `EntityCard`, `ImageBubble`, `ImagePreview` (`ImagePreview.svelte.js`), `RelationalGraph`, `StoryLibrary`, and `VisualWing` (the developer-telemetry wing lives inline as the `dev_wing` snippet in `Profile.svelte`; `AudioWing.svelte` kept orphaned/unexported).
- **Molecules (`@molecules`, [src/ui/molecules/index.js](./src/ui/molecules/index.js))**: Domain-agnostic widgets (`BracketList`, `CardSkeleton`, `Dialog`, `Dropdown`, `FeedShell`, `MacroText`, `Modal`, `RawJson`, `SourceField`, `StoryboardTitle`, `StoryCard`, `TextField`).
- **Atoms (`@atoms`, [src/ui/atoms/index.js](./src/ui/atoms/index.js))**: Primitive controls (`Accordion`, `Avatar`, `Backdrop`, `Button`, `Icon`, `Label`, `LayoutGrid`, `ProgressBar`, `ScrollArea`, `Shimmer`, `Slider`, `Toggle`, `Tooltip`, `Typewriter`) plus `tooltip` / `pin_tooltip_menu` / `hide_tooltip` controls.

### Rank 4 - Simulation Engine (`src/engine/`)

- **Public Barrel ([src/engine/index.js](./src/engine/index.js))**: Exports `chrono_engine`, `generate_closing`, `generate_user_draft`, and `run_mock` (`chrono.svelte.js`); `import_entities` and `parse_entity_profile` (`lifecycle.js`); and `capture_story_image` and `refine_image_prompt` (`scenography.js`).
- **Internal Chain**: `transport.js` (single-flight FIFO queue + Perchance `generate_text` / mock streaming; started generations are never interrupted), `turns.js` (stateless LLM steps with zero `@state` imports), and `chrono.svelte.js` (stateful turn execution, vector backfill/physics, background Caretaker consolidation).

### Rank 3 - Reactive State (`src/state/`)

Acyclic 3-store Svelte 5 rune DAG (`session` -> `execution` / `interface`), re-exported via [src/state/index.js](./src/state/index.js):

- [src/state/interface.svelte.js](./src/state/interface.svelte.js) (`InterfaceStore`, `app`): Navigation (`view`, `profile_open`), viewport listeners, `settings` (`db.kv_settings`), and storyboard draft staging (`selected_*`).
- [src/state/execution.svelte.js](./src/state/execution.svelte.js) (`ExecutionStore`, `execution`): Turn execution state (`phase`, `busy`, `loading`, `stream`, `recover`).
- [src/state/session.svelte.js](./src/state/session.svelte.js) (`SessionStore`, `session`): Active entities (`active_user`, `active_ai`, `active_fractal`), `round`, deduplicated `feed`, story/log CRUD, and auto-save `$effect.root`.

### Rank 2 - Data & Persistence (`src/data/`)

Pure persistence layer (zero Svelte runes, zero `@media` or upward imports) exposed via [src/data/index.js](./src/data/index.js):

- [src/data/db.js](./src/data/db.js): Dexie `"rpglitch"` (`version(6)`), `set_versionchange_quiesce`, and active session pointer.
- [src/data/entity-repository.js](./src/data/entity-repository.js): `entities` facade and single-transaction `seed_premades()`.
- [src/data/story-library.js](./src/data/story-library.js): `stories` facade, `simulation_log` CRUD, and empty-attachment row cleanup.
- [src/data/records.js](./src/data/records.js): `normalize_entity`, `create_entity`, `filter_entity_epistemics`, `apply_profile_to_entity`.
- [src/data/card-codec.js](./src/data/card-codec.js) & [src/data/exporters.js](./src/data/exporters.js): TavernAI V2/V3 & PNG `tEXt` codecs and Markdown transcript exports.

### Rank 2 - Sensory Cortex (`src/media/`)

Peer to `@data` (zero `@data` or upward imports), exposed via [src/media/index.js](./src/media/index.js):

- [src/media/audio.svelte.js](./src/media/audio.svelte.js): `play_sfx` and `Audio` singleton (silent boot, user-gesture `AudioContext`, notification chime, `destroy()` on `pagehide`).
- [src/media/motion.svelte.js](./src/media/motion.svelte.js): `motion` store (`is_reduced`), `guarded_transition`, kinetic actions (`pulse`, `roll`, `shimmy`, `stab`), transitions, and card flights.
- [src/media/image-generation.js](./src/media/image-generation.js): Pure `visual_engine` Perchance image pipe behind `CircuitBreaker` with SVG fallback.
- [src/media/embedder.svelte.js](./src/media/embedder.svelte.js): Client-side WebGPU + OPFS Tier 1 semantic embedder (`class Embedder`) for memory vectorization.
- [src/media/design.css](./src/media/design.css): Generated from [DESIGN.md](./DESIGN.md) via `npm run design:sync`.

### Rank 1 - Simulation Core (`src/simulation/`)

Pure deterministic domain logic (zero Svelte runes, zero I/O) exposed via [src/simulation/index.js](./src/simulation/index.js):

- [src/simulation/brackets.js](./src/simulation/brackets.js): `parse_tagged_fields`, `format_tagged_fields`, `apply_tagged_field_deltas`, `extract_entity_relationships`.
- [src/simulation/physics.js](./src/simulation/physics.js): `select_speaker_turns`, `evaluate_round_physics` (stateless vector physics for `step_distance`, `stagnation`, `future_alignment`).
- [src/simulation/intake-editor.js](./src/simulation/intake-editor.js) & [src/simulation/proofreader.js](./src/simulation/proofreader.js): LLM->DB cleaning (`strip_cognition_blocks`, `parse_think_block`, `safe_parse_json`, `clean_image_prompts`, `sanitize_visual_text`) and DB->UI rendering (`parse_message`).
- [src/simulation/history.js](./src/simulation/history.js) (`resolve_caretaker_target`, `normalize_history_beat`, `reconstruct_history_from_feed`, `select_caretaker_history`), [src/simulation/retrieval.js](./src/simulation/retrieval.js) (Signal-Gated Weighted RRF + Two-Tier Sieve RAG + MMR diversity reranking), & [src/simulation/prompts.js](./src/simulation/prompts.js) (`PURPOSE_CORES`, `compile_prompt`, `build_cast_map`).

### Rank 0 - Definitions (`src/definitions/`) & Shared Utilities (`src/utils/`)

- **Definitions ([src/definitions/index.js](./src/definitions/index.js))**: Strictly data-only (`@config` imports only) - `narrative-styles.js` (24 `NARRATIVE_STYLES`), `entity-taxonomy.js` (flat 6-key `ENTITY_TAXONOMY`, `TEMPORAL_KEYS`, `TEMPORAL_FIELD_SYNTAX`, `QUADRANT_ICONS`, `CLEAR_TOKENS`, `VISUAL_EXCLUDED_KEYS`, `CLOTHING_KEYS`), `visual-styles.js` (26 `VISUAL_STYLES`), and `premades.js` (10 `PREMADES`).
- **Utilities ([src/utils/index.js](./src/utils/index.js))**: `tokens.js` (generated), `palette.js`, `math.js` (CSPRNG + FNV-1a), `text.js` (`tokenize_inline_markdown` + XML escaping), `macros.js` (`@ENTITY` handles), `html.js` (`DOMPurify` with `SANITIZE_NAMED_PROPS: true`), `ingestion.js` (`validate_url`, magic-byte `validate_image`, `fetch_web`), `dom.js` (`install_environment_hardening`), `actions.js` (`safe_html`, `auto_resize`, `on_dismiss_outside`), and `async.js` (`create_job_queue`, `enqueue_llm_job`, `CircuitBreaker`).

## Global Invariants & Side Effects

1. **P1 User Agency**: Never speak, act, or think on behalf of the biological User; non-user entities remain third-person limited.
2. **P4 Zero Backwards Compatibility**: Update all downstream consumers directly; never retain legacy shims or aliases.
3. **Epistemic Wall**: Filter `| hide` entries via `format_tagged_fields` and `filter_entity_epistemics` (`see_hidden: "own"` / `"none"`).
4. **Single-Flight LLM Execution**: All LLM jobs flow through [src/engine/transport.js](./src/engine/transport.js) (`max_concurrency: 1`) as a strict FIFO queue. A generation that has begun is never interrupted — it runs to completion, failure, or the user's explicit Stop; later jobs simply wait.
5. **Client Side Effects**: Mutates IndexedDB `"rpglitch"`, `window.sessionStorage`, `window.name`, DOM portals, `AudioContext`, and Perchance host globals.

## Verification

- **Full Local CI Gate**: `npm run verify` (runs `lint`, `audit`, and `test`)
- **Test Suite**: `npm test` (Vitest across `src/` and `.agents/skills/*/scripts/`)
- **Production Bundle**: `npm run build` (outputs single-file `index.html` `<= 4.00 MB`)
