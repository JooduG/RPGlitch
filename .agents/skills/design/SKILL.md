---
name: design
description: >-
  Visual design system, CSS token pipeline, layout, and structural interaction governance (UI router) for RPGlitch. Use when authoring or reviewing DESIGN.md tokens, color palettes, typography, glassmorphic surfaces, static component layouts, structural interaction contracts, adversarial UI stress-testing, or running pnpm run design:sync and pnpm run audit:design. Do NOT use for kinetics, tactile timing, transitions, animations, or View Transitions choreography (use motion), sound synthesis (use audio), or Svelte 5 rune state architecture (use svelte).
---

# Design System, Layout & Interaction Governance

**Role**: King Designer & UI Router (routes kinetics/tactile timing to `motion`, sound to `audio`)  
**Objective**: Anchor every color, typographic scale, elevation surface, layout geometry, and structural interaction contract in `DESIGN.md` tokens across `src/ui/atoms/` and `src/ui/molecules/` with zero viewport overflow, zero drift, and WCAG 2.2 parity.

## 1. Mandatory Pre-Flight & Pitfalls Check

> **CRITICAL**: Before modifying [DESIGN.md](../../../DESIGN.md), CSS tokens, or UI components, read [PITFALLS.md](./PITFALLS.md) to avoid known regressions.

### Reference & Scripts Map

- [PITFALLS.md](./PITFALLS.md) — Pre-flight empirical scar tissue (read before any token or UI edit).
- [references/anti-slop.md](./references/anti-slop.md) — Color, typography, dark-surface, and hierarchy craft rules (consult before designing or styling components).
- [references/interaction-matrix.md](./references/interaction-matrix.md) — **Read when building or auditing interactive controls, cards, tables, modals/popovers, keyboard shortcuts, or mobile touch/keyboard behavior.**
- [references/prototyping.md](./references/prototyping.md) — Isolated multi-variant Svelte 5 `{#key}` prototyping and temporary `.proto-picker` switcher (consult when comparing 2–3 competing design directions before promoting to `src/ui/`).
- [references/adversarial/break-ui.md](./references/adversarial/break-ui.md) — 3-Phase adversarial UI stress-test protocol (consult when stress-testing components or layouts).
- [references/adversarial/worst-case-catalog.md](./references/adversarial/worst-case-catalog.md) — Adversarial fixture dictionary across 10 data categories (use during Phase 2 of `break-ui.md`).
- [scripts/sync-css.js](./scripts/sync-css.js) — Forward compiler (`DESIGN.md` -> `src/media/design.css` + `src/utils/tokens.js`).
- [scripts/audit-design.js](./scripts/audit-design.js) — Static CSS/Svelte rule scanner, hallucinated `var(--*)` detector, and unused-token auditor.
- [scripts/audit-google-design.js](./scripts/audit-google-design.js) — `@google/design.md` frontmatter schema validator.
- [scripts/token-utils.js](./scripts/token-utils.js) — Shared token parser, `{category.token}` resolver, and source walker.
- Core workspace contracts: [DESIGN.md](../../../DESIGN.md), [README.md](../../../README.md), [src/ui/atoms/index.js](../../../src/ui/atoms/index.js), and [src/ui/molecules/index.js](../../../src/ui/molecules/index.js).

## 2. Scope, When to Skip & Exclusivity Boundary

- **Design Scope**: `DESIGN.md` frontmatter tokens, color calibration, entity signatures, typography stacks, glassmorphic surfaces, static layout geometry, structural interaction contracts (semantics, touch/select thresholds, Undo, `Shift+F10`, streaming a11y), modal/dialog structure, `bits-ui` wrapper boundaries, and token compilation/audits.
- **When to Skip**: Skip this skill when modifying pure simulation/data logic (`src/engine/`, `src/simulation/`, `src/state/`, `src/data/`), authoring kinetic/tactile motion or transitions, or implementing audio/TTS synthesis.
- **Exclusions**:
  - [motion](../motion/SKILL.md): Kinetics, tactility, press timing (`<= 150ms`), hover dwell (`300–500ms`), scroll-detach, duration budgets, easing curves (`--ease-out`, `--ease-in-out`, `--ease-drawer`), and View Transitions choreography.
  - [audio](../audio/SKILL.md): Web Audio API synthesis, procedural SFX, and Web Speech TTS playback.
  - [simulation](../simulation/SKILL.md): Turn/round physics, character/caretaker loop, and state schemas.
  - [housekeeping](../housekeeping/SKILL.md): Repository-wide verification gates (`pnpm run verify`) and ignore/deploy workflows.
  - Global `svelte` skill: Svelte 5 Runes architecture and component reactivity rules.

## 3. Token Architecture & Aesthetic Calibration

### Three Dials Baseline (Nordic Cockpit Terminal)

All visual design decisions calibrate to the following `1–10` scale targets:

- **Layout Variance (`4–5 / 10`, Controlled Clinical Geometry)**: Structured alignments with intentional grid contrast for telemetry monitors and narrative dialogue.
- **Motion Intensity (`5–6 / 10`, Responsive Kinetic Telemetry)**: Snappy, damped physics with zero theatrical delay; see [motion](../motion/SKILL.md) for timing rules.
- **Visual Density (`8–9 / 10`, Subterranean Research Terminal)**: High-information workspace featuring somatic vectors (numerical character axes in `src/config.js`), prompt brackets (`[KEY: VALUE]` tags in `--font-mono`), and tabular figures (`tabular-nums`).

### 4-Tier Token Hierarchy

Always read [DESIGN.md](../../../DESIGN.md) before UI work. `DESIGN.md` is the sole authoritative source (compiled to `src/media/design.css` and `src/utils/tokens.js`):

- **T1–T3 (`@theme` tokens)**: Frontmatter categories `colors`, `typography` (`--font-sans`, `--font-heading`, `--font-display`, `--font-mono`), `rounded`, `spacing` (including T3 organism dimensions `spacing-character-card-*`, `spacing-fractal-card-*`), and `theme` (compiled under `/* --- COMPONENTS --- */` in `src/media/design.css`).
- **T4 (`@utility` & `@layer base`)**: Compiled CSS utilities defined in `DESIGN.md` fenced blocks: `mask-border-solid`, `glass-input`, `terminal-box`, `message--prologue`, and `prologue-awaiting-flight`.

### Token Purity, Signatures & ESLint Boundary

- **Mandate Tokens First**: Use `DESIGN.md` tokens wherever a domain token exists (surfaces, entity signatures, typography, radii, spacing, shadows, z-index, durations/easing). Prefer native Tailwind v4 `@theme` utility classes (`z-sticky`, `z-overlay`, `z-popover`, `z-modal`, `z-tooltip`, `z-toast`, `z-max`, `duration-fast`, `duration-standard`, `shadow-standard`, `rounded-standard`) over verbose `var(--...)` arbitrary syntax or hardcoded `z_index` props, and keep local `z-0`–`z-30` values scoped inside `isolate` containers.
- **Permitted Tailwind & CSS Primitives**: Standard Tailwind v4 layout/structural utilities, neutral surface/text utilities (`bg-white/5`, `text-frisk`), and `color-mix(in oklch, var(--color-signature) 10%, oklch(from var(--color-chalk) l c h / var(--opacity-muted)))` are permitted where no semantic token fits.
- **Border & Outline Restraint**: Never add generic `border-white/10`, `border-white/5`, `border-gunmetal`, or no-op `border-transparent` borders on glass surfaces, dropdowns, tooltips, pills, or dividers — let surface contrast, blur, and shadow separate layers. Reserve visible borders/outlines strictly for intentional signature frames (`border-signature*`, `border-frisk/20` empty slots), semantic error states (`border-red/*`), and keyboard `focus-visible:outline` accessibility rings.
- **Global Form-Control & Placeholder Baseline**: `DESIGN.md` `@layer base` already resets `input, textarea` (`background: transparent; border: none; outline: none;`), `textarea` (`resize: none`), `input[type="number"]` (spinners stripped), and `input::placeholder, textarea::placeholder` (`oklch(from var(--color-frisk) l c h / 0.6)`, `italic`). Never re-declare `bg-transparent`, `border-none`, `outline-none`, `resize-none`, or redundant `placeholder:*` overrides on form controls; reuse `@utility glass-input` instead of hand-rolling glass border/background math.
- **No `"DEFAULT"` Sentinel Copy in UI**: Treat `"default"` sentinel options as unselected in dropdown triggers (display the action `label`, e.g. `"Select Visual Style"`) and expose a flush `"Clear"` action in searchable dropdown headers instead of a `"DEFAULT"` list row.
- **ESLint Unknown-Class Gate**: [eslint.config.js](../../../eslint.config.js) enforces `better-tailwindcss/no-unknown-classes`. Register new semantic utilities as `@utility` in `DESIGN.md` (or add non-utility component classes to the ESLint ignore whitelist).
- **Entity Signature Contrast (`>= 4.5:1`)**: Because `signatures` in `DESIGN.md` span dark greens (`#15803d`) to high-luminance yellows (`#fde047`, `#fbbf24`, `#84cc16`), text-bearing containers tinted by `--color-signature` must use translucent `color-mix()` wells or dark scrims over obsidian surfaces (as in `ChatBubble.svelte` and `Profile.svelte`), or pair solid high-luminance fills with dark `--color-chalk` ink.
- **15-Signature Palette & Pigment Contract**: `DESIGN.md` `signatures:` is a YAML map (`color-<token>: <Pigment Name>`) for all 15 accent colors. `sync-css.js` compiles `SIGNATURE_COLORS` (frozen array of 15 short lowercase tokens) and `PALETTE` (`token -> { label, value, css }`; `PALETTE_CSS_VARIABLES` is removed). Stored `signature_color` values and `palette.js` lookups are **strict exact lowercase token matches** (no case-insensitive shims or alias tables; unmapped values fall back to the 15-color hash pool). UI surfaces display Title-Case pigment names (`entry.label`, e.g. `"Scientific Teal"`), while `fetch_image_prompt()` emits lowercase pigment names (`"electric cyan"`).
- **No Pure-Black Drops**: Use tinted `--shadow-whisper`, `--shadow-standard`, and `--shadow-ambient` over `#0b101a` (`--color-bg-gradient-1`).
- **Portal Stacking**: Dropdown portals (`Dropdown.svelte`) must sit at `calc(var(--z-index-modal) + 1)` (`401`) — above modals (`400`) and strictly below tooltips (`500`). Never share `var(--z-index-tooltip)`.

## 4. Layout Geometry, Structural Interaction Contracts & Gotchas

### 4-Tier Veto Cascade & RPGlitch 3-Zone Mapping

Resolve design/UX conflicts strictly in this order (`if/then`):

1. **If** accessibility/parity, abort control, or data safety conflicts with anything -> **Parity & Access wins** (absolute veto).
2. **If** atmosphere/mood conflicts with sustained reading -> **Reading Calm wins** (`>= 4.5:1` contrast, contrast plates over imagery, calibrated `50–75` char prose).
3. **If** drama/flair conflicts with OOC editing speed -> **Web Determinism wins** (Control Room stays fast, predictable, safe).
4. **Expressive feel** applies only to rare Stage moments after tiers 1–3 pass.

**Zone Map**: **Stage** = `Storymode.svelte` (reading calm, narrative pacing); **Boundary** = `Console.svelte` (abort control & visible mode/status); **Control Room** = `Profile.svelte` (incl. the inline `dev_wing` developer-telemetry snippet), `StoryLibrary.svelte` (deterministic web UX).

### Layout Geometry & Perchance Normalization

- **Viewport Grid & Mobile Breakpoint**: Use the 12x12 golden-ratio stage grid (`--spacing-grid-width`, `--spacing-grid-height`, bounded via `min(clamp(...), 100vw / 100dvh)`), `min-h-dvh` over `h-screen`, and the `< 48rem` (`768px`) mobile breakpoint tracked in [interface.svelte.js](../../../src/state/interface.svelte.js).
- **Defensive Columns & Numeric Stability**: Place `min-w-0` on text flex/grid children (`minmax(0, 1fr)`), `wrap-anywhere` on long unbroken values, `shrink-0` on avatars/icons, and `tabular-nums` on dynamic counters and telemetry figures.
- **Scrollbar Suppression**: Never use `.no-scrollbar` (fails ESLint). Use [ScrollArea.svelte](../../../src/ui/atoms/ScrollArea.svelte) or `scrollbar-none [&::-webkit-scrollbar]:hidden` (as in `Dropdown.svelte` and `Modal.svelte`).
- **Modal & Dialog Layout**: Left-align header titles and body copy (`items-start text-left`); right-align footer actions (`justify-end gap-standard` in `Dialog.svelte`, `gap-2` in custom modal footers). Add inline `style="display: flex;"` on HTML5 landmark `<footer>`/`<header>` containers alongside Perchance `normalize.css v3` `:where(...)` rules in `DESIGN.md`.

### Structural Interaction Contracts

Read [references/interaction-matrix.md](./references/interaction-matrix.md) for the full element, zone, parity, and safety lookup tables.

- **Semantic Honesty**: `<a href>` navigates (preserves middle-click/Cmd/Ctrl-click); `<button type="button">` mutates in place; execute actions on up-event (`click` / `pointerup`, WCAG 2.5.2).
- **Cursor & Touch Geometry**: `cursor: pointer` on enabled controls, `not-allowed` on disabled, `grab`/`grabbing` on sliders/drag handles. Target floor `>= 24×24px` (WCAG 2.5.8 AA); coarse-pointer targets `>= 44×44px` (`48px` primary) with `>= 8px` gap via transparent padding; `touch-action: manipulation` on buttons, `pan-y` on horizontal scrollers; `overscroll-behavior-y: contain` on the chat feed; **global non-negotiable `1rem` (`16px`) minimum font size** across all UI text and form controls (`text-whisper`/`text-small`, enforced by `SUB_16PX_FONT`), while `type-body` / `body` sits at `1.125rem` (`18px`) with `html` kept at `1rem` (`16px`) (sole exception: `Avatar.svelte` container-scaled fallback initials; never use `maximum-scale=1`).
- **Selects, Toggles & Disabled Submits**: `< 5` options -> segmented control / radios / toggle; `5–12` -> Select; `> 12` -> searchable `Dropdown` (auto-engages `> 12`, e.g. style pickers). Toggles take **immediate effect** (no Save button); submit-gated forms use checkboxes. Avoid mystery disabled submit buttons: keep submit enabled with inline validation or use `aria-disabled="true"` + visible reason. Lock button width while loading; keep `opacity-30 cursor-not-allowed` for `disabled` and `brightness-90` / `brightness-75`, `grayscale*`, `cursor-wait`, `pointer-events-none`, and `finally`-guarded lock release for `busy`.
- **Hover & Card Parity**: Hover emphasizes, never gates (`[@media(hover:none)]:opacity-100`, gate custom CSS `:hover` inside `@media (hover: hover)`). Never nest interactive elements inside a card button (`EntityCard` heading is the single tab stop when `MacroText` buttons exist; `StoryCard.svelte` is the touch-at-rest precedent).
- **Context Menu Parity (Active Rule)**: Any custom `contextmenu` surface must also open via `Shift+F10` anchored to the element and provide a visible `⋯` trigger. _(Standalone `ContextMenu.svelte` has been replaced by `CardHover.svelte` + native right-click.)_
- **Blast-Radius Safety & Undo**:
  - High-blast-radius / irreversible deletes (`Storymode` entry deletes, `StoryLibrary`/`Profile` deletes, and local pre-beta `"Wipe Data?"`): Tier 2 confirm-only `role="alertdialog"` with solid danger-red (`bg-red`) confirm button, explicit verb-noun labels (`Delete story` / `Keep story`, never Yes/No/OK), **mandatory initial keyboard focus on Cancel/Keep**, disabled backdrop/Enter confirm, and no timed hold-to-confirm (WCAG 2.5.7).
  - Routine reversible OOC deletes: execute immediately with inline Undo or a **non-auto-dismissing, user-dismissible** Undo toast (never auto-dismiss sole Undo in 3–5s — WCAG 2.2.1; do not force inline Undo banners onto the Stage).
- **Streaming & Reading A11y**: History uses `role="log"`; active streaming message sets `aria-busy="true"` silently (never `aria-live` on the streaming text node); one pre-mounted empty sr-only `<div role="status" aria-live="polite">` announces completion once. **Never steal focus from the composer when a stream starts or completes.** Scope `user-select: none` strictly to buttons, tabs, labels, and drag handles — never prose.

### Gotchas

- **Perchance Iframe — BANNED `history.pushState()`**: Never use `history.pushState()` for fullscreen overlay/modal routing inside RPGlitch's Perchance iframe.
- **iOS Virtual Keyboard (`100dvh` trap)**: `100dvh` alone fails on iOS Safari; combine `interactive-widget=resizes-content` with a `requestAnimationFrame`-throttled `window.visualViewport` (`resize` + `scroll`) inset calculation (`layoutHeight - visualViewport.height - visualViewport.offsetTop`) for bottom-docked composers.
- **Backdrop Drag-Dismiss Trap**: On informational modals with backdrop dismiss, require both `pointerdown` and `pointerup` outside the panel so drag-selecting text out of an input never closes the modal; disable backdrop dismiss on dirty forms and destructive confirms.
- **`:focus-within` Card Trap (Pitfall #34)**: Use `group-focus-visible` / `:has(:focus-visible)` rather than raw `:focus-within` on cards so mouse clicks and focus restore do not lock hover/HUD state.
- **Shortcut Collisions**: Guard keyboard shortcuts with `!event.isComposing` (IME) and `!event.altKey` when checking `ctrlKey` (European AltGr sends `ctrlKey && altKey`); single-key shortcuts must be disableable, remappable, or component-focus-scoped (WCAG 2.1.4).
- **Streaming `aria-live` Trap**: Never place `aria-live` directly on the token-receiving node (causes stammered fragments or endless re-reads).

## 5. UI Atoms, Molecules, Organisms & State Sovereignty

- **Directory Structure**:
  - [src/ui/atoms/](../../../src/ui/atoms/index.js) (`14` atoms + `tooltip` action): `Accordion`, `Avatar`, `Backdrop`, `Button`, `Icon`, `Label`, `LayoutGrid`, `ProgressBar`, `ScrollArea`, `Shimmer`, `Slider`, `Toggle`, `Tooltip`, `Typewriter`.
  - [src/ui/molecules/](../../../src/ui/molecules/index.js) (`11` molecules): `BracketList`, `CardSkeleton`, `Dialog`, `Dropdown`, `FeedShell`, `MacroText`, `Modal`, `SourceField`, `StoryboardTitle`, `StoryCard`, `TextField`.
  - [src/ui/organisms/](../../../src/ui/organisms/index.js): `CardHand`, `CardHover`, `ChatBubble`, `Console`, `DevBubble`, `EntityCard`, `ImageBubble`, `ImagePreview`, `ImagePreview.svelte.js`, `RelationalGraph`, `StoryLibrary`, `VisualWing` (no `DevWing.svelte` — the developer-telemetry wing is inline in `Profile.svelte`; `AudioWing.svelte` kept orphaned/unexported).
  - `src/ui/` root stage views: `Storyboard.svelte`, `Storyboard.svelte.js`, `Storymode.svelte`, `Profile.svelte`, `Profile.svelte.js`.
- **Bits UI (`^2.20.6`) Boundary**: Organisms and stage views consume `@atoms` and `@molecules` first. Direct `bits-ui` imports (`AlertDialog`, `Avatar`, `Button`, `Collapsible`, `Dialog`, `Label`, `Meter`, `Progress`, `ScrollArea`, `Select`, `Slider`, `Switch`, `Tooltip`) stay encapsulated inside `src/ui/atoms/` and `src/ui/molecules/`. `Dropdown.svelte` wraps `Select` (no `DropdownMenu` or `Popover` exists). Use `{#snippet child({ props })}` for render delegation and keep `bind:ref` and `origin-(--transform-origin)` internal to wrappers. Rely on `bits-ui` for ARIA roles and modal focus management.
- **Reactive State Ownership Matrix**:
  - [src/state/session.svelte.js](../../../src/state/session.svelte.js) (`session`): Active entities (`active_user`, `active_ai`, `active_fractal`), `round`, `feed`.
  - [src/state/execution.svelte.js](../../../src/state/execution.svelte.js) (`execution`): Simulation lifecycle (`phase` = `"idle"` | `"generating"` | `"locked"`, `busy`, `loading`, `stream`, watchdog).
  - [src/state/interface.svelte.js](../../../src/state/interface.svelte.js) (`app`): Modal/view routing, `< 48rem` viewport state, settings, and storyboard staging.

## 6. View Transition Names & Motion Boundary

- **Jurisdiction**: Delegate all duration budgets, easing curves, scale physics, and entrance/exit choreography to [motion/SKILL.md](../motion/SKILL.md). Only apply design token bindings (e.g., `duration-fast ease-(--ease-out) active:scale-sink`).
- **Canonical View-Transition Names**: Registered in `DESIGN.md`: `card-slot-ai`, `card-slot-user`, `card-slot-fractal`, `entity-morph-fractal`, and `unified-console` (bound dynamically in `EntityCard.svelte`, `App.svelte`, and `Console.svelte`).
- **Guarded Transitions Only**: Trigger DOM view transitions exclusively via `guarded_transition(callback, options)` from [motion.svelte.js](../../../src/media/motion.svelte.js) — never call raw `document.startViewTransition()` directly.
- **Directive Isolation**: Never combine `view-transition-name` with Svelte `transition:`, `in:`, or `out:` directives on the same DOM node.

## 7. Token Compilation, Audits & Visual Inspection

1. **Compile Tokens**: Run `pnpm run design:sync` (`node .agents/skills/design/scripts/sync-css.js`) after editing `DESIGN.md` to regenerate `src/media/design.css` and `src/utils/tokens.js` (also invoked automatically by `designTokenSync()` in `vite.config.js`). `signatures:` maps `color-<token>: <Pigment Name>`, and every referenced token must be an `oklch(...)` or `#hex` color. Use `pnpm run design:sync:test` to run `sync-css.test.js`, or `pnpm run agent:sync` to also sync ignore layers and hooks. All CLI scripts support `--help`.
2. **Audit Design Compliance**:
   - `pnpm run audit:design`: Runs `audit-design.js` (exits `1` on rules such as hover `translateY`, legacy `--spacing-<num>`, or hallucinated `var(--*)` variables; prints unused-token diagnostics) and `audit-google-design.js` (`npx designmd lint`, exits `1` on broken reference `errors > 0`, warnings non-blocking).
   - `pnpm run lint`: Runs ESLint (`better-tailwindcss/no-unknown-classes`) and Stylelint.
   - `pnpm run verify`: Full gate (`lint`, `audit`, `test`) before finalizing work.
3. **Browser & Stitch Workflows**:
   - **Browser Verification**: Launch `pnpm run dev` (`http://localhost:4001`) or `pnpm run preview` (`http://localhost:8080`) and inspect via `chrome-devtools` MCP whenever modifying layout structure, modal overlays, view-transition groups, or responsive behavior at `320px` / `< 48rem` / desktop widths to verify zero visual bleed and `< 0.1` CLS.
   - **Stitch Prompt Structure**: When authoring screens for Stitch (`stitch` skill / `StitchMCP`), document each functional block with `## [Screen]`, `### [Area]`, `- **Description**:`, `- **Intent**:`, and `- **Tokens**:` referencing exact `DESIGN.md` frontmatter keys.

## 8. Bright-Line Constraints & Pre-Done Validation Checklist

- **NEVER** edit `src/media/design.css` or `src/utils/tokens.js` by hand — edit `DESIGN.md` and run `pnpm run design:sync`.
- **NEVER** invent `.no-scrollbar` or unregistered CSS classes without defining `@utility` in `DESIGN.md` or whitelisting in `eslint.config.js`.
- **NEVER** call raw `document.startViewTransition()` or mix `view-transition-name` with Svelte transition directives.
- **NEVER** import raw `bits-ui` directly inside organisms or stage views when a wrapper exists in `src/ui/atoms/` or `src/ui/molecules/`.
- **ALWAYS** apply `min-w-0` + `wrap-anywhere` on flex/grid text columns, `shrink-0` on avatars/icons, and `style="display: flex;"` on modal `<header>`/`<footer>` containers.

### Tier 0 — Ship-Blockers

- [ ] WCAG A/AA parity: no hover-only or drag-only paths; `Shift+F10` + visible `⋯` on any new/edited custom `contextmenu`; targets `>= 24×24px` (`>= 44×44px` coarse); global `>= 1rem` (`16px`) font floor (no `maximum-scale=1`).
- [ ] Safety & focus: confirm dialogs use explicit verb-noun labels and put initial keyboard focus on Cancel/Keep; zero auto-dismissing sole Undo toasts; no `history.pushState()` overlay routing in Perchance iframe.
- [ ] Streaming a11y: `role="log"` history, silent `aria-busy="true"` during stream, single pre-mounted `role="status"` completion announcer, zero composer focus theft.
- [ ] `pnpm run design:sync` and `pnpm run design:sync:test` pass if `DESIGN.md` changed; `pnpm run audit:design` and `pnpm run verify` exit `0`.

### Tier 1 — Polish

- [ ] Modified components follow [references/anti-slop.md](./references/anti-slop.md) dark-surface, contrast (`>= 4.5:1`), measure (`50–75` chars / `~58–65ch`, `line-height: 1.5–1.6`, `font-weight >= 400`), and token rules.
- [ ] Cursor semantics (`pointer`, `not-allowed`, `grab`/`grabbing`), width-locked loading buttons, and Select `< 5` / `> 12` thresholds respected.
- [ ] Dynamic slots survive [break-ui.md](./references/adversarial/break-ui.md) + [worst-case-catalog.md](./references/adversarial/worst-case-catalog.md) at `320px`, `< 48rem`, and `200%` zoom with CLS `< 0.1` inspected via `chrome-devtools` (`:4001` or `:8080`).

## Tailwind v4 Token & OKLCH Invariants

- Keep `--blur-*` and `--brightness-*` values bare (no `blur()`/`brightness()` wrapper) so Tailwind v4 generates native `backdrop-blur-*` and `brightness-*` utilities.
- Prefix dynamic theme colors with `color-*` (`color-signature`, `color-dev`) so Tailwind generates native `text-signature` / `bg-signature` / `border-signature` utilities that dynamically inherit `style:--color-signature`.
- `--color-*: initial;` locks Tailwind to 100% `DESIGN.md` OKLCH tokens (keep `color-white` and `color-black` in `DESIGN.md`, and keep `sync-css.js` accepting `oklch(`).
