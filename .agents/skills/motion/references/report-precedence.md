# Report Precedence: Generic AI-RP Motion Advice vs Local Law

Source reviewed: root report `AI Roleplay UX och Motion.md` (repo HEAD `45896992`, 2026-12-22) — a competent generic synthesis (IBM Carbon productive/expressive tokens, Material 3 Expressive damping ratios, Apple fluid-interface springs, frequency-based budgets, WCAG 2.2). Its figures/formulas are lost as `[imageN]` placeholders in the committed markdown. This ledger records what RPGlitch adopted, what it already had, and what was rejected — local empirical rules in `../SKILL.md` + `../PITFALLS.md` always outrank the report.

## Adopted from the report (2026-12-22)

| Report item | RPGlitch implementation |
| :-- | :-- |
| In-app motion setting (System / Normal / Reduced) on top of the OS query | **Rejected by user 2026-12-22** (hates the dropdown; primary-audience app). Implemented briefly, then purged whole: no setting, no override API — OS query only |
| `prefers-reduced-transparency: reduce` solidifies glass surfaces | DESIGN.md CSS layer: `.glass-panel` / `.glass-input` drop `backdrop-filter`, solid `--color-frozen` |
| Screen-reader streaming pattern: silent stream (`aria-busy`) + one polite completion announcement, no focus theft | `Storymode.svelte`: pre-mounted sr-only `role="status"` announcer fires once per finished turn |
| 44 px coarse-pointer targets with spacing | Already present (`.touch-target-coarse`); extended to ChatBubble header actions |
| Mobile keyboard: 16 px input font (no iOS focus zoom) + `interactive-widget=resizes-content` | DESIGN.md coarse-pointer rule forces 16 px on `textarea/input/select`; viewport meta gains `interactive-widget=resizes-content` (progressive enhancement, Android/Chromium) |

## Already aligned before the report (no change)

- Compositor-only animation (transform/opacity/clip-path) with the CSS Grid `0fr -> 1fr` accordion exception (`MOTION_LAYOUT_PROPS`).
- Origin-aware entrances from scale 0.95, never `scale(0)`; no `ease-in` on UI entrances; exits faster than entrances (160 ms vs 300 ms).
- Stick-to-bottom streaming that disconnects the moment the user scrolls up; a real, keyboard-reachable Stop button wired to generation abort.
- `content-visibility: auto` on streaming/settled prose blocks; virtualized feed.
- `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` is identical to the report's recommended drawer curve.

## Rejected for RPGlitch (local law wins)

| Report recommendation | Why rejected here |
| :-- | :-- |
| Underdamped springs with overshoot (ζ ≈ 0.6–0.85) for spatial/dice/swipe/delight motion | Skill law: zero overshoot/bounce in RPGlitch UI; damped `--spring-*` tokens only |
| Raw `document.startViewTransition()`; VT for tree views/modals | `guarded_transition()` only, parent routers only, true `view-transition-name` slot morphs only (PITFALLS #1/#2/#8) |
| 0 ms animation tier for 100+/day actions | The 150 ms `duration-fast` token is the high-frequency floor (Tier 1 budget) |
| Per-word fade / blurIn (150–250 ms) over streamed prose | Purpose test: cut motion on live LLM token streaming |
| Hover transforms gated by `(hover: hover) and (pointer: fine)` | Theme hover transforms are a blocking `THEME_HOVER_TRANSFORM` heresy; touch suppression via `(hover: none), (pointer: coarse)` instead |
| Springs with velocity handoff as the default for grabbable panels | Lane partition: CSS transitions own persistent state (Lane 1), springs are tactile impulses (Lane 2). Draggable surfaces need a skill amendment first |
| Swipe-variant branching trees, dice/haptics/audio layers | Feature scope, not motion updates; branching conflicts with the current linear trio model (regenerate-rollback) |
