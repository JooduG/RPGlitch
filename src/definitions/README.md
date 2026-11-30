# RPGlitch Definitions Registry (`src/definitions/`)

## Overview

`src/definitions/` holds the declarative rules, taxonomies, and style catalogs for **RPGlitch**: dynamics equilibrium protocols and trigger predicates, literary narrative style catalogs, the 4-layer character/fractal profile taxonomy, starter character and fractal blueprints, regex-based prose detox dictionaries, and diffusion visual style specifications. Its public barrel [`index.js`](./index.js) (`@definitions`) re-exports `*` from all 6 definition modules, accompanied by 5 unit test suites (`narrative-styles.test.js`, `premades.test.js`, `entity-taxonomy.test.js`, `detox-rules.test.js`, `visual-styles.test.js`).

## Interface

### 1. Barrel Entry Point (`index.js`)

- [`index.js`](./index.js) (`@definitions`): Re-exports `*` from `dynamics-registry.js`, `narrative-styles.js`, `premades.js`, `entity-taxonomy.js`, `detox-rules.js`, and `visual-styles.js`.

### 2. Dynamics Registry & Physics Rules (`dynamics-registry.js`)

- [`dynamics-registry.js`](./dynamics-registry.js):
  - `default_dynamics_for_scope(scope)`: Builds an axis-to-`DYNAMICS.SCALE.MID` (`50`) map for `"character"` or `"fractal"` scope.
  - `DYNAMICS_RULES`: Frozen array (`Object.freeze([...])`) of 18 threshold/trigger predicate objects `{ id, when, directive }` (12 single-axis baselines and 6 Paradox Compounds).

### 3. Literary Narrative Styles (`narrative-styles.js`, `narrative-styles.test.js`)

- [`narrative-styles.js`](./narrative-styles.js) (tested by [`narrative-styles.test.js`](./narrative-styles.test.js)):
  - `NARRATIVE_STYLES`: Frozen catalog of 24 `NarrativeStyle` records (`default`, `anais_nin`, `anna_zaires`, `bernardo_bertolucci`, `cara_mckenna`, `cormac_mccarthy`, `david_lynch`, `edgar_allan_poe`, `george_rr_martin`, `haruki_murakami`, `hd_carlton`, `hp_lovecraft`, `jane_austen`, `jrr_tolkien`, `lee_child`, `penelope_douglas`, `philip_k_dick`, `sally_rooney`, `samuel_delany`, `stephen_king`, `william_gibson`, `ernest_hemingway`, `joe_abercrombie`, `arthur_morgan`).
  - `get_narrative_style(style_key = "default")`: Returns `NARRATIVE_STYLES[style_key]` or `NARRATIVE_STYLES.default`.

### 4. Profile Taxonomy & Leaf Mapping (`entity-taxonomy.js`, `entity-taxonomy.test.js`)

- [`entity-taxonomy.js`](./entity-taxonomy.js) (tested by [`entity-taxonomy.test.js`](./entity-taxonomy.test.js)):
  - `ENTITY_TAXONOMY`: Single flat table of all entity profile fields (`id`, `name`, `summary`, `pov` with `first`/`third` perspectives, plus the 6 temporal fields `eternal_physical`, `eternal_non_physical`, `present_physical`, `present_non_physical`, `future`, `past`), each carrying `temporal_quadrant`, optional `substance` (`"Physical"` / `"Non-Physical"`), `merge`, and per-type (`character`, `fractal`) `label` and `description`.
  - `TEMPORAL_KEYS`: Frozen array of the 6 temporal keys derived directly from `ENTITY_TAXONOMY`.
  - `TEMPORAL_FIELD_SYNTAX`: Universal syntax rules shared by UI placeholders/tooltips and the Caretaker prompt.
  - `resolve_entity_type(type)`: Normalizes `"fractal"` vs `"character"`.

### 5. Prose Detox & Anti-AI Rules (`detox-rules.js`, `detox-rules.test.js`)

- [`detox-rules.js`](./detox-rules.js) (tested by [`detox-rules.test.js`](./detox-rules.test.js)):
  - `DETOX_RULES`: Frozen consolidated array of all 123 prose detox and Tier 1A/1B anti-AI substitution rules using unified replacement pools, conjugation maps, or callback functions.

### 6. Visual Diffusion Styles (`visual-styles.js`, `visual-styles.test.js`)

- [`visual-styles.js`](./visual-styles.js) (tested by [`visual-styles.test.js`](./visual-styles.test.js)):
  - `VISUAL_STYLES`: Frozen catalog of 26 `VisualStyle` entries (`none` plus 25 camera- or composition-configured visual engines).
  - `get_visual_style(style_key = "none")`: Returns `VISUAL_STYLES[style_key]` or `VISUAL_STYLES.none`.

### 7. Premade Entities & Blueprints (`premades.js`, `premades.test.js`)

- [`premades.js`](./premades.js) (tested by [`premades.test.js`](./premades.test.js)):
  - `PREMADES`: Shallow-frozen array (`Object.freeze([...])`) of all 10 starter blueprints (7 characters: `orion`, `glitch`, `silvers`, `hank`, `elias`, `julien`, `beast`; 3 fractals: `nova`, `ashenweald`, `tartarus`).

## Invariants

- **Barrel Re-Export & Strictly Downward Imports (`index.js`)**: `src/definitions/index.js` re-exports `*` from all 7 definition modules; modules import solely from `@config` and `@utils`.
- **Dynamics Axis & Rule Alignment (`dynamics-registry.js`)**: `DYNAMICS_RULES` is frozen (`Object.freeze([...])`); all 18 rules evaluate against a complete 6-axis dynamics map seeded at `DYNAMICS.SCALE.MID` (`50`).
- **Narrative Style Key Integrity (`narrative-styles.js`)**: Every entry in `NARRATIVE_STYLES` enforces `key === record.id`.
- **Flat 6-Key Temporal Schema & Merge Semantics (`entity-taxonomy.js`)**: `TEMPORAL_KEYS` is derived from `ENTITY_TAXONOMY` entries with `temporal_quadrant`; `merge` is `"append"` exclusively for `past` and `"replace"` (default) for all other temporal fields.
- **Unified Rule Completeness & Ordering (`detox-rules.js`)**: Every non-callback rule in `DETOX_RULES` supplies a non-empty unified `string[]` replacement pool (or conjugation map of `string[]` pools), uses `pattern`-only `/gi` `RegExp` keys, and maintains specific-before-generic ordering across sections.
- **Visual Style Engine Mutual Exclusion (`visual-styles.js`)**: `"none"` omits `engine`; all 25 styled entries define `medium`, `palette`, `texture`, and strictly one of `camera` or `composition` (never both).
- **Premade Blueprint Shallow Freezing (`premades.js`)**: `PREMADES` is shallow-frozen (`Object.freeze([...])`) while individual blueprint objects are plain literals.

## Side Effects

- **Pure Definitions**: `dynamics-registry.js`, `narrative-styles.js`, `premades.js`, `entity-taxonomy.js`, `detox-rules.js`, and `visual-styles.js` perform no external I/O, storage writes, or cross-module mutations.

## Verification

- Run full suite: `npm test`
- Run package unit tests: `npx vitest run src/definitions/` (runs all 5 test suites: `narrative-styles.test.js`, `premades.test.js`, `entity-taxonomy.test.js`, `detox-rules.test.js`, `visual-styles.test.js`)
