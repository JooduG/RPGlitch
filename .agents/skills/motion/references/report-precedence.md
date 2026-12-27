# Report Precedence: Generic AI-RP Motion Advice vs Local Law

Source reviewed: `web-interaction-and-ux-design.md` (merged 2026-12-26 from retired `AI Roleplay UX och Motion.md` and `scratch/web-interaction.md`; cited by title only so archiving it later breaks no links). Local empirical rules in `../SKILL.md` + `../PITFALLS.md` and `../../design/SKILL.md` always outrank the external report.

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

## 2026-12-27 Locked Rulings (Post-Merge Audit)

- **Reconfirmed Local Law (C1–C5, C11, C15)**: Tier 1 (`150ms` floor) / Tier 2 (`300–500ms`, `780ms` composite) budgets (`0ms` only for high-frequency keyboard repeats/typing), zero-overshoot damped springs, `MOTION_EASE_IN` CSS ban, zero per-word streaming motion, `guarded_transition()` canonical slots only, OS-only `prefers-reduced-motion`, dark-only Nordic Terminal theme, and exclusion of unbuilt AI-RP features (swipes, branching trees, IC/OOC switch).
- **Confirm Dialogs (C6)**: Solid danger red kept on the confirm-dialog Delete button, paired with explicit verb-noun labels (`Delete story` / `Keep story`) and **mandatory initial keyboard focus on Cancel/Keep**.
- **Split C7 (Active Rule + Tracked Debt)**: `Shift+F10` + visible `⋯` context-menu parity is now an **active rule** (existing `ContextMenu.svelte` tracked in `ROADMAP.md`). Undo is split: keep confirm dialogs for high-blast-radius deletes (stories/characters); routine reversible OOC deletes use inline Undo or a **non-auto-dismissing, user-dismissible** Undo toast (never a 3–5s timed toast, never forced inline banners on the Stage; existing `Storymode` delete tracked in `ROADMAP.md`).
- **Mobile & Perchance Iframe (C14)**: Adopted `visualViewport` rAF keyboard-lift Gotcha; **explicitly banned `history.pushState()` overlay routing** inside the Perchance iframe.
- **Adopted Guardrails (C8–C10, C12, C13)**: Enabled/`aria-disabled` submits + width-locked loading, `:has(:focus-visible)` over raw `:focus-within`, `@media (hover: hover)` CSS gating alongside `THEME_HOVER_TRANSFORM` ban, calibrated `50–75` real-char measure (`~58–65ch`, `line-height: 1.5–1.6`, `font-weight >= 400`), and audio guardrails (`400 Hz–4 kHz` band, iOS `visibilitychange` `resume()`, mute decoupled from `prefers-reduced-motion`, visual counterpart).
