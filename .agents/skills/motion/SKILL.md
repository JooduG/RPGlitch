---
name: motion
description: >-
  Kinetics, tactility, transitions, easing curves, View Transitions, and reduced-motion enforcement in RPGlitch (`src/media/motion.svelte.js`). Specialist skill routed from `design` for anything temporal, tactile, or animated. Use when modifying `DESIGN.md` transitions/keyframes, press timing, hover dwell, streaming scroll-detach, `@media` kinetic actions (`pulse`, `roll`, `shimmy`, `stab`), card flights (`fly_card_*`, storyboard flights), or `guarded_transition()`. Do NOT use for static tokens, layouts, or structural interaction contracts (`design`), SFX/TTS (`audio`), simulation turns (`simulation`), or general runes (`svelte`).
---

# Kinetics, Tactility & Transitions Governance

Specialist routed from [design](../design/SKILL.md) for anything temporal, tactile, or animated.

## 1. Mandatory Pre-Flight & Reference Map

> **CRITICAL**: Read [PITFALLS.md](./PITFALLS.md) before modifying any CSS transition, Svelte `in:`/`out:`/`transition:` directive, `@media` motion helper, or View Transition.

- [PITFALLS.md](./PITFALLS.md) — Empirical scar tissue (View Transition snapshot conflicts, reduced-motion scope, Tailwind class gates, `fly_card_*` contracts, `Button.svelte` suppression, `$effect.root`/race cleanup, overlay-to-overlay handoffs, non-morph View Transitions, and `$effect`/`requestAnimationFrame`/`setTimeout` mount state machines).
- [references/audit-and-standards.md](./references/audit-and-standards.md) — Canonical `DESIGN.md` token/budget reference, purpose decision test, 3-layer reduced-motion model, numeric thresholds, and `P0`–`P2` audit rubric.
- [references/recipes.md](./references/recipes.md) — Verified RPGlitch Svelte 5 + Tailwind v4 + `@atoms` / `@molecules` + `@media` patterns.
- [references/report-precedence.md](./references/report-precedence.md) — Generic AI-RP UX report vs local law: what was adopted, what was rejected, and why (read before importing any external motion advice).
- Core workspace contracts: [DESIGN.md](../../../DESIGN.md), [README.md](../../../README.md), [src/media/motion.svelte.js](../../../src/media/motion.svelte.js).

Sibling skills (out of scope): [design](../design/SKILL.md), [audio](../audio/SKILL.md), [simulation](../simulation/SKILL.md).

## 2. The 5-Lane Animation Engine Partition Map

Every UI motion in RPGlitch belongs to **exactly one lane**. Cross-lane contamination is prohibited:

| Lane | Domain | Permitted Technologies | Strict Invariant |
| :-- | :-- | :-- | :-- |
| **Lane 1** | Persistent In-Place State | CSS transitions, Tailwind tokens (`duration-fast`, `ease-out`), CSS Grid (`grid-rows-[0fr]` / `grid-rows-[1fr]`) | **NEVER** use `$effect`, `requestAnimationFrame`, or `setTimeout` to toggle CSS transition classes. |
| **Lane 2** | Tactile Micro-Impulses | `@media` WAAPI & Spring actions (`pulse`, `roll`, `shimmy`, `stab`) | **ALWAYS** set `node.dataset.kinetic = "true"` so `Button.svelte` strips CSS `transform` conflicts. |
| **Lane 3** | Conditional Mount Surfaces | Svelte `in:` / `out:` / `transition:` directives (`overlay_in`, `overlay_out`, `item_in`) | **NEVER** manage entry/exit states with paired `$state` booleans (`render_active` + `is_visible`), `requestAnimationFrame`, and `setTimeout`. |
| **Lane 4** | Spatial Card & View Transfers | `guarded_transition()` (for View Transition slots) OR `fly_card_*` / `fly_storyboard_cards_into_prologue()` (for clone flights) | **NEVER** invoke `guarded_transition()` inside child components (e.g., `EntityCard`); only parent routers/controllers trigger View Transitions. |
| **Lane 5** | Inter-Surface Handoffs | Snap-close (`duration: 0` or fast `150ms` exit) or stationary background stacking during overlay handoffs | **NEVER** animate two blurred backdrops or slide/fade a drawer and a modal simultaneously on the same tick. |

## 3. Tokens & `@media` Runtime Contract

- **Tokens**: Edit motion primitives strictly in [DESIGN.md](../../../DESIGN.md) and run `pnpm run design:sync` to compile `src/media/design.css` and `src/utils/tokens.js`. Use `DESIGN.md` motion tokens (`--transition-duration-*`, `--ease-*`, `--spring-*`) via `resolve_ms`, `resolve_string`, and `resolve_number` from `@utils` — see [references/audit-and-standards.md](./references/audit-and-standards.md) for the full token and Two-Tier Motion Budget tables.
- **View Transitions**: Wrap every root view switch, card swap, or profile morph in `guarded_transition(callback, { className })` from `@utils`, flushing Svelte 5 DOM state via `flushSync()`. `DESIGN.md` `::view-transition-*` enforces `prefers-reduced-motion: reduce`.
- **`@media` Exports** (`src/media/motion.svelte.js`, Rank 2 leaf — zero upward imports):
  - `motion` (`{ is_reduced }` synced live to the OS `(prefers-reduced-motion: reduce)` query; there is deliberately NO in-app override — primary-audience app, user rejected the setting UI 2026-12-22).
  - Kinetic actions: `pulse`, `roll`, `shimmy`, `stab` (all four are suppressed when `motion.is_reduced` is `true`; `roll` returns before setting `dataset.kinetic`).
  - Svelte transitions: `overlay_in` (`300ms`), `overlay_out` (`160ms`), `item_in` (`300ms`) — auto-collapse to `0ms` when `motion.is_reduced` is `true`.
  - Clone flights & helpers: `fly_card_in()`, `fly_card_out()`; `capture_storyboard_flight()` + `fly_storyboard_cards_into_prologue()` (internally guarded). See [references/recipes.md](./references/recipes.md).

## 4. Motion Conflict Tiebreakers (`if/then`)

Apply the 4-tier veto cascade to temporal and tactile decisions:

1. **If** `prefers-reduced-motion` or accessibility conflicts with motion -> **Parity wins** (instant swap or `0ms` collapse across all 3 layers).
2. **If** motion sits under sustained Stage reading or live LLM streaming -> **Reading Calm wins** (zero per-word fade/blurIn, zero vertical `translateY` on prose).
3. **If** expressive motion leaks into Control Room tools (`Profile`, `DevWing`, `StoryLibrary`) -> **Productive Speed wins** (`<= 300ms` Tier 1, `0ms` on high-frequency keyboard repeats/typing, zero overshoot).
4. **If** the user scrolls upward during live streaming -> **User Control wins** (stick-to-bottom auto-scroll detaches immediately and re-engages only on manual return to bottom or Jump button).

## 5. Gotchas

- **Press vs. Commit Split (WCAG 2.5.2)**: `pointerdown` / `:active` owns visual press response (`active:scale-sink`, `<= 150ms`); `pointerup` / `click` commits the action so sliding off cancels cleanly.
- **Hover Menu Dwell**: Cascading hover menus require `300–500ms` enter dwell and `500ms` exit grace (or safe-triangle aiming) to avoid accidental flicker.
- **View Transitions Reduced-Motion & Collisions**: View Transitions do **not** automatically honor `prefers-reduced-motion` (must be explicit in `DESIGN.md` CSS), and any duplicate `view-transition-name` document-wide cancels the transition.
- **No Animated `backdrop-filter: blur()`**: Animating blur causes mobile GPU frame collapse — fade blurred layers by `opacity` alone.
- **Local Law Over External Reports**: Keep Tier 1 (`150ms` floor) / Tier 2 (`300–500ms`, `780ms` composite), zero-overshoot springs, and the `MOTION_EASE_IN` ban (no CSS `ease-in`; use faster exit durations with `--ease-out`/`--ease-drawer`).

## 6. Bright-Line Constraints & Pre-Done Validation Checklist

- **ALWAYS** verify utility, keyframe, and token names in [DESIGN.md](../../../DESIGN.md) or `src/media/design.css` before authoring Tailwind classes or animations.
- **ALWAYS** gate `fly_card_in` / `fly_card_out` callers with `if (!motion.is_reduced)` and ensure any `setTimeout` fallback paired with `animationend`/`transitionend` exceeds the CSS duration (e.g., `CSS_DURATION + 50ms`).
- **ALWAYS** commit state synchronously before launching `fly_card_in` (passing an `AbortSignal` to cancel on dismiss or re-select); never defer state mutations into `on_land`, block clicks with an in-flight boolean, or clear an existing slot before a replacement is committed.
- **NEVER** call raw `document.startViewTransition()` or combine `view-transition-name` with Svelte `transition:` / `in:` / `out:` directives on the same DOM element.
- **NEVER** add hover `transform` rules in theme CSS (`THEME_HOVER_TRANSFORM` `[HERESY]` in `audit-design.js`) or bypass `@media (hover: none), (pointer: coarse)` touch suppression.
- **NEVER** use `transition-all` (`MOTION_TRANSITION_ALL`), `scale-0` (`MOTION_SCALE_ZERO`), layout box-model CSS transitions (`MOTION_LAYOUT_PROPS`), or `ease-in` on UI controls (`MOTION_EASE_IN`, except `fly_card_out`'s JS `EXIT_EASE`).

### Tier 0 — Ship-Blockers

- [ ] 3-layer reduced-motion compliance verified: CSS `0.01ms`, `@media` `motion.is_reduced`, and manual caller guards (`fly_card_in` / `fly_card_out`, custom Tailwind `duration-*`).
- [ ] View Transitions use `guarded_transition()` only (no raw `document.startViewTransition()`), unique `view-transition-name`, and zero mixed Svelte `transition:` directives.
- [ ] Stick-to-bottom streaming scroll detaches immediately on upward user scroll; no per-word motion on live LLM prose.
- [ ] `npx vitest run src/media/motion.test.js`, `pnpm run audit:design` (`0` `HERESY`), and `pnpm run verify` exit `0`.

### Tier 1 — Polish

- [ ] Tier 1 (`<= 300ms`) / Tier 2 (`300–500ms`, `780ms` composite) budgets, asymmetric faster exits, and `scale(0.95)` origin-aware entrances (never `scale(0)`) respected.
- [ ] Hover dwell `300–500ms` / exit grace `500ms` on cascading menus; zero animated `backdrop-filter: blur()`.
- [ ] No `audit-design.js` `[ADVICE]` diagnostics left unaddressed on touched files.
