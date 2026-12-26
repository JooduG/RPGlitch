---
name: design
description: >-
  Visual design system, CSS token pipeline, and static layout governance for RPGlitch. Use when authoring or reviewing DESIGN.md tokens, color palettes, typography, glassmorphic surfaces, static component layouts, adversarial UI stress-testing, or running npm run design:sync and npm run audit:design. Do NOT use for interactive animations, easing curves, or View Transitions API choreography (use motion), sound synthesis (use audio), or Svelte 5 rune state architecture (use svelte).
---

# Design System & Static Layout Governance

**Role**: Visual Token & Static Layout Architect  
**Objective**: Anchor every color, typographic scale, elevation surface, and layout geometry in `DESIGN.md` tokens across `src/ui/atoms/` and `src/ui/molecules/` with zero viewport overflow or drift.

## 1. Mandatory Pre-Flight & Pitfalls Check

> **CRITICAL**: Before modifying [DESIGN.md](../../../DESIGN.md), CSS tokens, or UI components, read [PITFALLS.md](./PITFALLS.md) to avoid known regressions.

### Reference & Scripts Map

- [PITFALLS.md](./PITFALLS.md) — Pre-flight empirical scar tissue (read before any token or UI edit).
- [references/anti-slop.md](./references/anti-slop.md) — Color, typography, dark-surface, and hierarchy craft rules (consult before designing or styling components).
- [references/prototyping.md](./references/prototyping.md) — Isolated multi-variant Svelte 5 `{#key}` prototyping and temporary `.proto-picker` switcher (consult when comparing 2–3 competing design directions before promoting to `src/ui/`).
- [references/adversarial/break-ui.md](./references/adversarial/break-ui.md) — 3-Phase adversarial UI stress-test protocol (consult when stress-testing components or layouts).
- [references/adversarial/worst-case-catalog.md](./references/adversarial/worst-case-catalog.md) — Adversarial fixture dictionary across 10 data categories (use during Phase 2 of `break-ui.md`).
- [scripts/sync-css.js](./scripts/sync-css.js) — Forward compiler (`DESIGN.md` -> `src/media/design.css` + `src/utils/tokens.js`).
- [scripts/audit-design.js](./scripts/audit-design.js) — Static CSS/Svelte rule scanner, hallucinated `var(--*)` detector, and unused-token auditor.
- [scripts/audit-google-design.js](./scripts/audit-google-design.js) — `@google/design.md` frontmatter schema validator.
- [scripts/token-utils.js](./scripts/token-utils.js) — Shared token parser, `{category.token}` resolver, and source walker.
- Core workspace contracts: [DESIGN.md](../../../DESIGN.md), [README.md](../../../README.md), [src/ui/atoms/index.js](../../../src/ui/atoms/index.js), and [src/ui/molecules/index.js](../../../src/ui/molecules/index.js).

## 2. Scope, When to Skip & Exclusivity Boundary

- **Design Scope**: `DESIGN.md` frontmatter tokens, color calibration, entity signatures, typography stacks, glassmorphic surfaces, static layout geometry, modal/dialog structure, `bits-ui` wrapper boundaries, and token compilation/audits.
- **When to Skip**: Skip this skill when modifying pure simulation/data logic (`src/engine/`, `src/simulation/`, `src/state/`, `src/data/`), authoring interactive motion/transitions, or implementing audio/TTS synthesis.
- **Exclusions**:
  - [motion](../motion/SKILL.md): All duration budgets, easing curves (`--ease-out`, `--ease-in-out`, `--ease-drawer`), press scales, blur limits, and View Transitions choreography.
  - [audio](../audio/SKILL.md): Web Audio API synthesis, procedural SFX, and Web Speech TTS playback.
  - [simulation](../simulation/SKILL.md): Turn/round physics, character/caretaker loop, and state schemas.
  - [housekeeping](../housekeeping/SKILL.md): Repository-wide verification gates (`npm run verify`) and ignore/deploy workflows.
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
- **No Pure-Black Drops**: Use tinted `--shadow-whisper`, `--shadow-standard`, and `--shadow-ambient` over `#0b101a` (`--color-bg-gradient-1`).
- **Portal Stacking**: Dropdown portals (`Dropdown.svelte`) must sit at `calc(var(--z-index-modal) + 1)` (`401`) — above modals (`400`) and strictly below tooltips (`500`). Never share `var(--z-index-tooltip)`.

## 4. Layout Geometry, Scroll Containers & Perchance Normalization

- **Viewport Grid & Mobile Breakpoint**: Use the 12x12 golden-ratio stage grid (`--spacing-grid-width`, `--spacing-grid-height`, bounded via `min(clamp(...), 100vw / 100dvh)`), `min-h-dvh` over `h-screen`, and the `< 48rem` (`768px`) mobile breakpoint tracked in [interface.svelte.js](../../../src/state/interface.svelte.js).
- **Defensive Columns & Numeric Stability**: Place `min-w-0` on text flex/grid children (`minmax(0, 1fr)`), `wrap-anywhere` on long unbroken values, `shrink-0` on avatars/icons, and `tabular-nums` on dynamic counters and telemetry figures.
- **Scrollbar Suppression**: Never use `.no-scrollbar` (fails ESLint). Use [ScrollArea.svelte](../../../src/ui/atoms/ScrollArea.svelte) or `scrollbar-none [&::-webkit-scrollbar]:hidden` (as in `Dropdown.svelte` and `Modal.svelte`).
- **Modal & Dialog Layout**: Left-align header titles and body copy (`items-start text-left`); right-align footer actions (`justify-end gap-standard` in `Dialog.svelte`, `gap-2` in custom modal footers). Add inline `style="display: flex;"` on HTML5 landmark `<footer>`/`<header>` containers alongside Perchance `normalize.css v3` `:where(...)` rules in `DESIGN.md`.
- **Disabled vs. Busy States**: Reserve `opacity-30 cursor-not-allowed` for `disabled` controls. Busy controls (`Button`, `Dialog`, `Modal`, `Slider`, `Toggle`) apply `brightness-90` / `brightness-75`, `grayscale*`, `cursor-wait`, `pointer-events-none`, and `finally`-guarded lock release.
- **Input Semantics Audit Rules** (source: `scratch/web-interaction.md` "Designing Natural Web Interactions", adopted 2026-12-22; input-semantics precedence below the motion skill, above generic report advice):
  - **No Select under 5 options**: use a segmented control, radios, or a Toggle row instead — a full-width Dropdown for a 3-state setting is the canonical anti-pattern (in-app MOTION preference purged 2026-12-22).
  - **Hover emphasizes, never gates**: anything hover-revealed needs touch-at-rest parity (`[@media(hover:none)]:opacity-100`) and keyboard parity (`group-focus-within` / `focus-visible`). Applied to EntityCard titles (`StoryCard.svelte` is the precedent pattern).
  - **Reversible actions get persistent Undo, not upfront confirmations**: routine reversible operations execute immediately with inline Undo that stays until dismissed. Known non-compliant pattern: Storymode entry delete (confirm dialog, then a 5-second timed undo). Conversion deferred pending user decision (2026-12-22); recorded here as the audit target.
  - **Custom context menus need keyboard parity**: any `contextmenu` surface must also open on Shift+F10 anchored to the element (`EntityCard`, speaker gutter, `MacroText` handle menus). Implementation deferred pending user decision (2026-12-22); audit target recorded.
  - **Dropdowns auto-search past 12 items**: `Dropdown.svelte` renders a filter input when `searchable` is unset and `items.length > 12` (style pickers: 24 narrative / 26 visual).
  - **Never nest interactives inside a card button**: when `EntityCard` renders `MacroText` buttons (brackets/description), the card root drops `role="button"`/tabindex and the heading becomes the card's single keyboard activation stop (de-nested 2026-12-22).

## 5. UI Atoms, Molecules, Organisms & State Sovereignty

- **Directory Structure**:
  - [src/ui/atoms/](../../../src/ui/atoms/index.js) (`14` atoms + `tooltip` action): `Accordion`, `Avatar`, `Backdrop`, `Button`, `Icon`, `Label`, `LayoutGrid`, `ProgressBar`, `ScrollArea`, `Shimmer`, `Slider`, `Toggle`, `Tooltip`, `Typewriter`.
  - [src/ui/molecules/](../../../src/ui/molecules/index.js) (`11` molecules): `BracketList`, `CardSkeleton`, `Dialog`, `Dropdown`, `MacroText`, `Modal`, `SourceField`, `StoryboardTitle`, `StoryCard`, `TextField`, `UndoToast`.
  - [src/ui/organisms/](../../../src/ui/organisms/index.js): `CardHand`, `ChatBubble`, `Console`, `ContextMenu`, `DevBubble`, `DevWing`, `EntityCard`, `ImageBubble`, `ImagePreview`, `ImagePreview.svelte.js`, `RelationalGraph`, `StoryLibrary`, `VisualWing` (`AudioWing.svelte` kept orphaned/unexported).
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

1. **Compile Tokens**: Run `npm run design:sync` (`node .agents/skills/design/scripts/sync-css.js`) after editing `DESIGN.md` to regenerate `src/media/design.css` and `src/utils/tokens.js` (also invoked automatically by `designTokenSync()` in `vite.config.js`). Every entry in `signatures` and `PALETTE` must reference an `oklch(...)` or `#hex` color token. Use `npm run design:sync:test` to run `sync-css.test.js`, or `npm run agent:sync` to also sync ignore layers and hooks. All CLI scripts support `--help`.
2. **Audit Design Compliance**:
   - `npm run audit:design`: Runs `audit-design.js` (exits `1` on rules such as hover `translateY`, legacy `--spacing-<num>`, or hallucinated `var(--*)` variables; prints unused-token diagnostics) and `audit-google-design.js` (`npx designmd lint`, exits `1` on broken reference `errors > 0`, warnings non-blocking).
   - `npm run lint`: Runs ESLint (`better-tailwindcss/no-unknown-classes`) and Stylelint.
   - `npm run verify`: Full gate (`lint`, `audit`, `test`) before finalizing work.
3. **Browser & Stitch Workflows**:
   - **Browser Verification**: Launch `npm run dev` (`http://localhost:4001`) or `npm run preview` (`http://localhost:8080`) and inspect via `chrome-devtools` MCP whenever modifying layout structure, modal overlays, view-transition groups, or responsive behavior at `320px` / `< 48rem` / desktop widths to verify zero visual bleed and `< 0.1` CLS.
   - **Stitch Prompt Structure**: When authoring screens for Stitch (`stitch` skill / `StitchMCP`), document each functional block with `## [Screen]`, `### [Area]`, `- **Description**:`, `- **Intent**:`, and `- **Tokens**:` referencing exact `DESIGN.md` frontmatter keys.

## 8. Bright-Line Constraints & Verification Checklist

- **NEVER** edit `src/media/design.css` or `src/utils/tokens.js` by hand — edit `DESIGN.md` and run `npm run design:sync`.
- **NEVER** invent `.no-scrollbar` or unregistered CSS classes without defining `@utility` in `DESIGN.md` or whitelisting in `eslint.config.js`.
- **NEVER** call raw `document.startViewTransition()` or mix `view-transition-name` with Svelte transition directives.
- **NEVER** import raw `bits-ui` directly inside organisms or stage views when a wrapper exists in `src/ui/atoms/` or `src/ui/molecules/`.
- **ALWAYS** apply `min-w-0` + `wrap-anywhere` on flex/grid text columns, `shrink-0` on avatars/icons, and `style="display: flex;"` on modal `<header>`/`<footer>` containers.

### Verification Checklist

- [ ] New or modified components follow [references/anti-slop.md](./references/anti-slop.md) dark-surface, contrast, and token rules.
- [ ] All dynamic slots survive Phase 2 adversarial inputs from [break-ui.md](./references/adversarial/break-ui.md) and [worst-case-catalog.md](./references/adversarial/worst-case-catalog.md) (no horizontal overflow at `320px`, `< 48rem`, or `200%` zoom).
- [ ] New Dropdown/Select usage justified (≥5 options; search filter auto-engages >12 items); hover-only reveals have touch + focus parity; custom context menus have a Shift+F10 path (see §4 Input Semantics Audit Rules — undo/menu implementations are recorded audit targets, not yet shipped).
- [ ] `npm run design:sync` and `npm run design:sync:test` pass if `DESIGN.md` changed.
- [ ] `npm run audit:design` and `npm run verify` exit `0`.
- [ ] Browser layout & CLS (`< 0.1`) inspected via `chrome-devtools` on modified views/modals (`:4001` or `:8080`).

## Tailwind v4 Token & OKLCH Invariants

- Keep `--blur-*` and `--brightness-*` values bare (no `blur()`/`brightness()` wrapper) so Tailwind v4 generates native `backdrop-blur-*` and `brightness-*` utilities.
- Prefix dynamic theme colors with `color-*` (`color-signature`, `color-dev`) so Tailwind generates native `text-signature` / `bg-signature` / `border-signature` utilities that dynamically inherit `style:--color-signature`.
- `--color-*: initial;` locks Tailwind to 100% `DESIGN.md` OKLCH tokens (keep `color-white` and `color-black` in `DESIGN.md`, and keep `sync-css.js` accepting `oklch(`).
