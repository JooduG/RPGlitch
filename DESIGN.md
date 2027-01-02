---
name: RPGlitch
colors:
  color-bg-gradient-1: "oklch(0.173 0.022 263.72)"
  color-bg-gradient-2: "oklch(0.215 0.038 273.77)"
  color-bg-gradient-3: "oklch(0.242 0.054 286.33)"
  color-bg-gradient-4: "oklch(0.26 0.048 259.93)"
  color-amber: "oklch(0.79 0.17 70)"
  color-black: "oklch(0 0 none)"
  color-blue: "oklch(0.67 0.16 258)"
  color-chalk: "oklch(0.205 0 none)"
  color-cyan: "oklch(0.81 0.12 230)"
  color-dev: "{colors.color-teal}"
  color-emerald: "oklch(0.72 0.15 165)"
  color-frisk: "oklch(0.85 0.02 245)"
  color-frozen: "oklch(0.6 0.03 235)"
  color-green: "oklch(0.62 0.17 148)"
  color-gunmetal: "oklch(0.3 0.015 240)"
  color-indigo: "oklch(0.62 0.20 276)"
  color-lime: "oklch(0.83 0.19 128)"
  color-orange: "oklch(0.72 0.18 52)"
  color-pink: "oklch(0.70 0.20 350)"
  color-purple: "oklch(0.68 0.18 295)"
  color-red: "oklch(0.64 0.21 25)"
  color-rose: "oklch(0.80 0.11 5)"
  color-signature: "{colors.color-frozen}"
  color-teal: "oklch(0.75 0.13 196)"
  color-violet: "oklch(0.74 0.19 322)"
  color-white: "oklch(1 0 none)"
  color-yellow: "oklch(0.87 0.16 90)"
signatures:
  color-amber: Pumpkin Amber
  color-blue: Space Blue
  color-cyan: Electric Cyan
  color-emerald: Emerald Green
  color-green: Forest Green
  color-indigo: Deep Indigo
  color-lime: Toxic Green
  color-orange: Rusty Orange
  color-pink: Adrenaline Pink
  color-purple: Proud Purple
  color-red: Crimson Red
  color-rose: Soft Rose
  color-teal: Scientific Teal
  color-violet: Twilight Violet
  color-yellow: Lemon Yellow
typography:
  font-display:
    fontFamily: '"Satisfy", cursive'
  font-heading:
    fontFamily: '"Ubuntu Sans", sans-serif'
  font-mono:
    fontFamily: '"JetBrains Mono", monospace'
  font-sans:
    fontFamily: '"Inter", sans-serif'
rounded:
  radius-sharp: "{spacing.spacing-unit}"
  radius-tight: "{spacing.spacing-tight}"
  radius-standard: "{spacing.spacing-standard}"
spacing:
  # Base Scale (smallest -> largest)
  spacing-pixel: 1px
  spacing-unit: 0.25rem
  spacing-tight: calc(var(--spacing-unit) * 2)
  spacing-standard: calc(var(--spacing-unit) * 4)

  # Kinetic Offsets
  spacing-kinetic-shimmy-y: calc(var(--spacing-pixel) / 2)
  spacing-kinetic-shimmy-offset: "{spacing.spacing-pixel}"
  spacing-kinetic-stab-distance: "{spacing.spacing-unit}"

  # Grid System
  spacing-grid-row-unit: calc(var(--spacing-grid-height) / 12)
  spacing-grid-column-unit: calc(var(--spacing-grid-width) / 12)
  spacing-grid-width: clamp(20rem, 100vw, var(--spacing-grid-width-max))
  spacing-grid-width-max: min(clamp(50rem, calc(1.618 * 100dvh), 100vw), 100vw)
  spacing-grid-height: clamp(20rem, 100dvh, var(--spacing-grid-height-max))
  spacing-grid-height-max: min(clamp(25rem, calc(1.618 * 100vw), 100dvh), 100dvh)

  # Icons & Cards
  spacing-icon-small: calc(var(--spacing-unit) * 4)
  spacing-icon-medium: calc(var(--spacing-unit) * 8)
  spacing-character-card-width: calc(var(--spacing-grid-column-unit) * 2)
  spacing-character-card-height: calc(var(--spacing-grid-row-unit) * 5)
  spacing-fractal-card-width: calc(var(--spacing-grid-column-unit) * 4)
  spacing-fractal-card-height: calc(var(--spacing-grid-row-unit) * 4)
theme:
  # Motion — Durations (fastest -> slowest)
  transition-duration-fast: calc(var(--transition-duration-standard) * 0.5)
  transition-duration-standard: 300ms
  transition-duration-slow: calc(var(--transition-duration-standard) * 2)
  transition-duration-ambient: calc(var(--transition-duration-standard) * 6)

  # Motion — Easings & Shorthands
  ease-out: cubic-bezier(0.23, 1, 0.32, 1)
  ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)
  ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)
  ease-mech: cubic-bezier(0.74, 0, 0.2, 1)
  motion-dissolve: opacity var(--transition-duration-fast) var(--ease-out)
  motion-elastic: var(--transition-duration-standard) var(--ease-drawer)

  # Motion — Scales, Springs & Keyframe Animations
  scale-sink: "0.97"
  scale-lift: "1.02"
  scale-pulse: "1.05"
  spring-stiffness-standard: "0.15"
  spring-damping-standard: "0.8"
  animate-blink: blink var(--transition-duration-slow) step-end infinite
  animate-progress-indeterminate: progress-indeterminate var(--transition-duration-slow) var(--ease-in-out) infinite
  animate-pulse: pulse var(--transition-duration-ambient) cubic-bezier(0.4, 0, 0.6, 1) infinite
  animate-shimmer-sweep: shimmer-sweep var(--transition-duration-ambient) cubic-bezier(0.4, 0, 0.2, 1) infinite

  # Typography (smallest -> largest)
  text-whisper: 1rem
  text-whisper--line-height: 1.25
  text-small: 1rem
  text-small--line-height: 1.25
  text-standard: 1.125rem
  text-standard--line-height: 1.5
  font-weight-standard: 400
  font-weight-bold: 700

  # Elevation, Blur & Atmosphere (lightest -> heaviest)
  blur-haze: "{spacing.spacing-tight}"
  blur-mist: "{spacing.spacing-standard}"
  blur-frost: 2.5rem
  shadow-whisper: 0 var(--spacing-pixel) var(--spacing-pixel) oklch(from var(--color-chalk) l c h / var(--opacity-ghost))
  shadow-standard: 0 var(--spacing-unit) 0 oklch(from var(--color-chalk) l c h / var(--opacity-whisper))
  shadow-ambient: 0 0 calc(var(--spacing-unit) * 5) var(--color-chalk)
  drop-shadow-standard: 0 3px 4px oklch(from var(--color-chalk) l c h / var(--opacity-muted))
  inset-shadow-standard: inset 0 var(--spacing-pixel) var(--spacing-pixel) oklch(from var(--color-white) l c h / var(--opacity-ghost))
  text-shadow-standard: 0 var(--spacing-pixel) var(--spacing-tight) oklch(from var(--color-chalk) l c h / var(--opacity-muted))
  noise-url: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")

  # Opacity, Brightness & Fill (lowest -> highest)
  opacity-ghost: "0.1"
  opacity-whisper: "0.3"
  opacity-muted: "0.6"
  opacity-solid: "1"
  brightness-muted: "0.3"
  brightness-dim: "0.9"
  brightness-glow: "1.1"
  state-fill-start: 0%
  state-fill-end: 100%

  # Card Hover Calibration (Final Trinity hover stage, CardHover.svelte)
  card-hover-rest-opacity: "0.50"
  card-hover-active-opacity: "0.75"
  card-hover-glass-blur: 18px
  card-hover-highlight: "color-mix(in oklch, var(--color-signature) 62%, var(--color-frisk))"
  card-hover-soft-highlight: "color-mix(in oklch, var(--color-signature) 78%, var(--color-frisk))"
  card-hover-pupil-x: 0px
  card-hover-pupil-y: 0px
  card-hover-character-offset-x: 0px
  card-hover-character-rotation: 0deg
  card-hover-character-delay: 0ms
  card-hover-character-pull-y: -3em
  card-hover-fractal-twist: "2"
  card-hover-fractal-spiral-gain: "1.25"
  card-hover-ai-line-gain: "1"
  card-hover-user-twist: "1.5"
  card-hover-user-pulse-gain: "1"
  card-hover-user-ring-gain: "1"

  # Z-Index (lowest -> highest)
  z-index-sticky: "100"
  z-index-overlay: "200"
  z-index-popover: "300"
  z-index-modal: "400"
  z-index-tooltip: "500"
  z-index-toast: "600"
  z-index-max: "999"
---

# RPGlitch Design System

> "Depth is the ultimate luxury. Precision is the baseline of sovereignty."

This specification is the single source of truth for the RPGlitch visual token system and base stylesheets. YAML frontmatter conforms to the `@google/design.md` specification and compiles into Tailwind CSS v4 tokens ([src/media/design.css](src/media/design.css)) and the JavaScript token bridge ([src/utils/tokens.js](src/utils/tokens.js)).

## Overview

The interface is modeled as a subterranean Nordic research terminal - cool, deep, clinical, and restrained.

- **Atmosphere**: Abyssal four-stop backgrounds (`--color-bg-gradient-1` through `--color-bg-gradient-4`), subtle film grain calibrated to 10% opacity (`--opacity-ghost` with `--noise-url`), and diffused glassmorphic surfaces (`--blur-mist`).
- **Imagery Direction**: Prefer macro/micro natural textures (ice crystals, mineral grain, fabric weave), low-saturation palettes harmonized with the active signature color, and atmospheric stillness over high-action composition.
- **4-Tier Architecture**: T1 Foundations (units, timings, OKLCH palette tokens) → T2 Semantics (`colors`, `rounded`, `spacing`) → T3 Organisms (`spacing-character-*`, `spacing-fractal-*`) → T4 Realization (Tailwind utilities and custom `@utility` / `@layer base` rules compiled below).

## Colors

- **Core Neutrals & Surfaces**: `--color-chalk` (`oklch(0.205 0 none)`), `--color-gunmetal` (`oklch(0.3 0.015 240)`), `--color-frozen` (`oklch(0.6 0.03 235)`), `--color-frisk` (`oklch(0.85 0.02 245)`), `--color-white` (`oklch(1 0 none)`), `--color-black` (`oklch(0 0 none)`).
- **Developer Telemetry**: `--color-dev` aliases `--color-teal` for prompt brackets, vector diagnostics, and active engine telemetry.
- **Entity Signatures**: The `signatures` map designates 15 vibrant accent tokens, each paired with the pigment name shown in the UI and written into image prompts, compiled into `SIGNATURE_COLORS` and `PALETTE`. Components resolve `--color-signature` dynamically per entity, falling back to `--color-frozen`. Because high-luminance signatures (`--color-rose`, `--color-yellow`, `--color-lime`) fail `4.5:1` contrast under white text, text-bearing signature containers must use translucent `color-mix(in oklch, var(--color-signature) 10%, oklch(from var(--color-chalk) l c h / var(--opacity-muted)))` wells (or dark gradient scrims) over obsidian surfaces, or pair solid high-luminance fills with dark `--color-chalk` ink.

## Typography

| Primitive | Font | Size | Weight | Leading | Tracking | Job |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| `<h1>` | `Ubuntu Sans` | `clamp(2.25rem, 4vw + 1rem, 4rem)` | `600` | `1.1` | `-0.04em` | View hero |
| `<h2>` | `Ubuntu Sans` | `2rem` (`32px`) | `600` | `2.25rem` | `-0.04em` | Panel / modal title |
| `<h3>` | `Ubuntu Sans` | `1.5rem` (`24px`) | `600` | `1.75rem` | `-0.02em` | Card / section title |
| `<h4>` | `Ubuntu Sans` | `1.125rem` (`18px`) | `600` | `1.5rem` | `0` | Body-sized subhead / speaker |
| `<h5>` | `Ubuntu Sans` | `1rem` (`16px`) | `600` | `1.25rem` | `0` | Compact header |
| `<h6>` | `JetBrains Mono` | `1rem` (`16px`) | `500` | `1.25rem` | `0.06em` (CAPS) | Structural eyebrow |
| `type-body` | `Inter` | `1.125rem` (`18px`) | `400` | `1.5rem` | `0` | Prose, dialogue, bios, empty states |
| `type-interact` | `Inter` | `1rem` (`16px`) | `600` | `1.25rem` | `0` | Buttons, dropdowns, toggles, tooltips |
| `type-uppercase-label` | `JetBrains Mono` | `1rem` (`16px`) | `500` | `1.25rem` | `0.06em` (CAPS) | Non-heading labels, badges, tabs |
| `type-data` | `JetBrains Mono` | `1rem` (`16px`) | `400` | `1.25rem` | `0` (`tabular-nums`) | Telemetry, brackets, timestamps, meters |

### Usage Contract

Follow this decision order whenever styling text in a Svelte component:

1. **Structural headings (`<h1>`–`<h6>`)**: Use the bare semantic tag with **zero** font, size, weight, tracking, or leading utilities. Pick the tag by document outline (`h1` view hero → `h2` panel/modal → `h3` card/section → `h4` body-sized subhead/speaker → `h5` compact header → `h6` mono uppercase eyebrow).
2. **Inline-editable or clickable headings/prose**: Keep the semantic tag (`<h1>`–`<h6>`, `<p>`) mounted in both read and edit modes and place the `<input>`, `<textarea>`, or `<button>` _inside_ it. Form controls inherit all typographic properties (`font`, `letter-spacing`, `text-transform`, `text-shadow`, `color`) automatically-never duplicate heading classes onto an `<input>` or swap out the heading tag in edit mode.
3. **Non-heading UI elements**: Apply exactly one of the four everyday primitives directly on the leaf text element (never on a layout wrapper):
   - `type-body` - dialogue prose, bios, empty-state copy, and standalone `<textarea>` composers.
   - `type-interact` - buttons, dropdown triggers/items, context menu actions, toggles, sliders, and tooltips.
   - `type-uppercase-label` - non-heading uppercase labels, accordion triggers, badges, and telemetry tags (visually identical to `<h6>`).
   - `type-data` - uncapped monospace telemetry, prompt brackets, dev logs, timestamps, and tabular numeric meters.
4. **Closed primitives & plain-text modifiers**: Never layer font family, size, weight, tracking, or leading utilities onto `<h1>`–`<h6>` or `type-*` primitives (enforced by `check-typography.mjs`). Only color/opacity, `italic`, `truncate`/`line-clamp-*`, and alignment compose onto them. The locked utility allowlist (`text-whisper`, `text-small`, `text-standard` and `font-standard`, `font-bold`) is strictly for plain `Inter` inline fragments (`<span>`, `<strong>`, `<p>`) that do not carry a heading tag or `type-*` utility.

```css
@theme {
  @keyframes blink {
    0%,
    100% {
      opacity: 1;
    }

    50% {
      opacity: 0;
    }
  }

  @keyframes progress-indeterminate {
    0% {
      transform: translateX(-100%);
    }

    100% {
      transform: translateX(400%);
    }
  }

  @keyframes pulse {
    50% {
      opacity: 0.5;
    }
  }

  @keyframes shimmer-sweep {
    0% {
      background-position: 100% 0;
    }

    100% {
      background-position: -150% 0;
    }
  }
}

@theme inline {
  --shadow-glow: 0 0 var(--spacing-standard) var(--tw-shadow-color, var(--color-signature));
  --text-shadow-glow: 0 0 var(--spacing-tight) var(--tw-text-shadow-color, var(--color-signature));
}

@layer base {
  *,
  *::before,
  *::after {
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  html,
  body {
    color-scheme: dark;
    width: 100%;
    height: 100%;
    overflow: hidden;
    font-family: var(--font-sans);
    font-feature-settings: "cv02", "cv03", "cv04", "cv05", "cv06", "cv08", "dlig", "tnum";
    color: var(--color-frisk);
    background-color: var(--color-chalk);
    text-align: left;
  }

  body {
    font-size: var(--text-standard);
    line-height: var(--text-standard--line-height);
  }

  button {
    touch-action: manipulation;
  }

  input,
  textarea,
  select {
    font-size: max(1rem, 1em);
  }

  .skip-link {
    position: fixed;
    top: calc(var(--spacing-unit) * -20);
    left: var(--spacing-standard);
    z-index: var(--z-index-tooltip);
    padding: var(--spacing-tight) var(--spacing-standard);
    border-radius: var(--radius-sharp);
    background-color: var(--color-chalk);
    color: var(--color-frisk);
    font-family: var(--font-mono);
    transition: top var(--transition-duration-fast) var(--ease-out);
  }

  .skip-link:focus-visible {
    top: var(--spacing-standard);
    outline: var(--spacing-pixel) solid var(--color-white);
  }

  /* Structural Headings (locked to 0.25rem vertical rhythm; h4 = body size) */
  h1,
  h2,
  h3,
  h4,
  h5 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 600;
    color: var(--color-white);
    text-shadow: var(--shadow-ambient);
  }

  h1 {
    font-size: clamp(2.25rem, 4vw + 1rem, 4rem);
    line-height: 1.1;
    letter-spacing: -0.04em;
  }

  h2 {
    font-size: 2rem;
    line-height: calc(2.25 / 2);
    letter-spacing: -0.04em;
  }

  h3 {
    font-size: 1.5rem;
    line-height: calc(1.75 / 1.5);
    letter-spacing: -0.02em;
  }

  h4 {
    font-size: var(--text-standard);
    line-height: var(--text-standard--line-height);
    letter-spacing: 0;
  }

  h5 {
    font-size: var(--text-small);
    line-height: var(--text-small--line-height);
    letter-spacing: 0;
  }

  h6 {
    margin: 0;
    font-family: var(--font-mono);
    font-size: var(--text-whisper);
    font-weight: 500;
    line-height: var(--text-whisper--line-height);
    letter-spacing: 0.06em;
    color: var(--color-frozen);
    text-transform: uppercase;
  }

  code {
    font-family: var(--font-mono);
    font-size: var(--text-standard);
    font-variant-numeric: tabular-nums;
    background: oklch(from var(--color-chalk) l c h / var(--opacity-muted));
    padding: var(--spacing-pixel) var(--spacing-unit);
    border-radius: var(--radius-sharp);
  }

  a {
    color: inherit;
    text-decoration: none;
    transition: color var(--transition-duration-fast) var(--ease-out);
  }

  /* Chameleon form controls: inherit full typography from parent headings/containers */
  button,
  input,
  optgroup,
  select,
  textarea {
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    text-shadow: inherit;
    margin: 0;
    color: inherit;
  }

  button {
    cursor: pointer;
    background: none;
    border: none;
    padding: 0;
  }

  input:focus,
  textarea:focus,
  select:focus {
    outline: none;
  }

  input::placeholder,
  textarea::placeholder {
    color: oklch(from var(--color-frisk) l c h / 0.6);
    font-style: italic;
  }

  input,
  textarea {
    background: transparent;
    border: none;
    outline: none;
  }

  textarea {
    resize: none;
  }

  input[type="number"] {
    appearance: textfield;
  }

  input[type="number"]::-webkit-inner-spin-button,
  input[type="number"]::-webkit-outer-spin-button {
    appearance: none;
  }
}

/* --- Everyday Typography Primitives --- */

@utility type-body {
  font-family: var(--font-sans);
  font-size: var(--text-standard);
  font-weight: var(--font-weight-standard);
  line-height: var(--text-standard--line-height);
  letter-spacing: 0;
}

@utility type-interact {
  font-family: var(--font-sans);
  font-size: var(--text-small);
  font-weight: 600;
  line-height: var(--text-small--line-height);
  letter-spacing: 0;
}

@utility type-uppercase-label {
  font-family: var(--font-mono);
  font-size: var(--text-whisper);
  font-weight: 500;
  line-height: var(--text-whisper--line-height);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

@utility type-data {
  font-family: var(--font-mono);
  font-feature-settings: "zero", "ss01";
  font-size: var(--text-whisper);
  font-weight: var(--font-weight-standard);
  line-height: var(--text-whisper--line-height);
  letter-spacing: 0;
  font-variant-numeric: tabular-nums;
}
```

## Layout & Spacing

- **12x12 Golden Ratio Stage Grid**: Stage geometry derives from `spacing-grid-width` / `spacing-grid-height` constrained by a `1.618` golden aspect ratio, subdividing cleanly into `--spacing-grid-column-unit` and `--spacing-grid-row-unit` for entity (`2x5`) and fractal (`4x4`) cards.
- **Rhythm Scale**: Base quantum `--spacing-unit` (`0.25rem`), `--spacing-tight` (`0.5rem`), and `--spacing-standard` (`1rem`), paired with `--spacing-pixel` (`1px`) for hairline separators.
- **Scroll Contract**: Root `html, body` sets `overflow: hidden` to lock the fixed viewport stage; scrolling regions opt into `ScrollArea` or `overflow-y-auto`.
- **Host Isolation Bridge**: Perchance host pages inject unlayered `normalize.css v3` rules that force `display: block` on HTML5 landmark tags. The unlayered zero-specificity `:where(...)` rules below restore Tailwind `flex`, `inline-flex`, `grid`, and `hidden` utilities without resorting to `!important` overrides.

```css
/* Unlayered normalize.css v3 HTML5 landmark override bridge */
:where(article, aside, details, figcaption, figure, footer, header, main, nav, section).flex {
  display: flex;
}

:where(article, aside, details, figcaption, figure, footer, header, main, nav, section).inline-flex {
  display: inline-flex;
}

:where(article, aside, details, figcaption, figure, footer, header, main, nav, section).grid {
  display: grid;
}

:where(article, aside, details, figcaption, figure, footer, header, main, nav, section).hidden {
  display: none;
}

/* Global scrollbars */
::-webkit-scrollbar {
  width: var(--spacing-tight);
  height: var(--spacing-tight);
}

::-webkit-scrollbar-track {
  background: transparent;
  border-radius: var(--radius-sharp);
}

::-webkit-scrollbar-thumb {
  background: var(--color-gunmetal);
  border-radius: var(--radius-sharp);
}

::-webkit-scrollbar-thumb:hover {
  background: var(--color-frisk);
}

/* Touch capability & pointer gating */
@media (hover: none), (pointer: coarse) {
  button:hover,
  [role="button"]:hover,
  a:hover {
    transform: none;
    filter: none;
  }
}

/* Expand opt-in interactive targets to 44px minimum on coarse-pointer devices */
@media (pointer: coarse) {
  .touch-target-coarse {
    position: relative;
  }

  .touch-target-coarse::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 50%;
    width: 100%;
    height: 100%;
    min-width: 44px;
    min-height: 44px;
    transform: translate(-50%, -50%);
  }
}
```

## Elevation & Depth

- **Abyssal Shadows**: `--shadow-whisper`, `--shadow-standard`, and `--shadow-ambient` use `--color-chalk` (`oklch(0.205 0 none)`) rather than pure `#000` so surfaces merge naturally into the slate stage.
- **Z-Index Hierarchy**: Stage panels sit below explicit global tiers: `--z-index-sticky` (`100`), `--z-index-overlay` (`200`), `--z-index-popover` (`300`), `--z-index-modal` (`400`), `--z-index-tooltip` (`500`), `--z-index-toast` (`600`), and `--z-index-max` (`999`). Local stacking inside components uses Tailwind's `z-0`–`z-30` inside `isolate` containers.
- **Backdrop Filtration**: Glass panels pair `--color-chalk` (at `--opacity-muted`) / `--color-frozen` (at `--opacity-whisper`) with `--blur-mist` (`1rem`).

## Shapes

- **Border Radii**: `--radius-sharp` (`--spacing-unit`, `0.25rem`) for micro controls, badges, code pills, and terminal boxes; `--radius-tight` (`--spacing-tight`, `0.5rem`) for compact cards and nested controls; `--radius-standard` (`--spacing-standard`, `1rem`) for modal shells, inputs, and entity cards.
- **Masked Gradient Hairlines**: Active panels and inputs use `@utility mask-border-solid` (XOR CSS masking) rather than opaque inner fills so translucency stays unbroken across stacked backgrounds.
- **Purposeful Borders & Zero Nested Cards**: Group content via surface shifts, spacing, and typography rather than `1px` borders. Decorative borders are reserved for a small number of intentional cases (e.g., active focus rings, top-level modal/card shells, or `terminal-box`). Items _inside_ a field or panel (such as parsed `[KEY: VALUE]` bracket entries) must never be wrapped in individual bordered boxes or pills.

## Components

Interactive UI primitives (headless `bits-ui` wrappers, buttons, dialogs, dropdowns, sliders, fields, and meters) are split across domain-agnostic [src/ui/atoms/](src/ui/atoms/index.js) (`@atoms`) and [src/ui/molecules/](src/ui/molecules/index.js) (`@molecules`).

Active T4 utilities compiled from this specification:

- `@utility mask-border-solid`: XOR gradient mask utility for 1px illuminated borders on `::before` pseudo-elements.
- `@utility glass-panel`: Glassmorphic surface container with `--blur-mist`, `--shadow-standard`, and signature-tinted `::before` border glow for active/expanded states.
- `@utility glass-input`: Full-width glassmorphic field wrapper with signature-tinted hover/focus border glow and translucent well.
- `@utility terminal-box`: Monospaced console container styled with `--color-chalk` (at `--opacity-muted`), `--blur-mist`, `--radius-sharp`, and `--color-dev` borders.
- `@utility message--prologue` / `@utility prologue-awaiting-flight`: Opacity staging utilities for storyboard-to-storymode prologue card flight landing.
- `@utility card-hover-ai-scrim` / `@utility card-hover-fractal-character` / `@utility card-hover-fractal-summary` / `@utility card-hover-user-character` / `@utility card-hover-user-summary`: Entity-specific card hover text-scrim transitions (per-character `--card-hover-character-offset-x`, `--card-hover-character-rotation`, and `--card-hover-character-delay` set inline by EntityCard).

Two-tier motion discipline governs animations:

- **Tier 1 (UI Controls, < 300ms)**: Discrete interactions (buttons, toggles, menus, dialogs) stay under 300ms using `--ease-out` / `--ease-in-out` and `--scale-sink` (`0.97`).
- **Tier 2 (Macro Card Choreography, 300ms–500ms)**: Spatial card flights, storyboard hand fan lifts (`--scale-lift`), and 3D profile flips use damped `--ease-drawer` / `--ease-out` curves - never bouncy spring overshoot.

```css
/* --- T4: Realization (Interactive Utilities & Motion) --- */

@utility mask-border-solid {
  /* stylelint-disable property-no-vendor-prefix */
  -webkit-mask:
    linear-gradient(#fff 0 0) content-box,
    linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  /* stylelint-enable property-no-vendor-prefix */
  mask:
    linear-gradient(#fff 0 0) content-box,
    linear-gradient(#fff 0 0);
  mask-composite: exclude;
}

@utility message--prologue {
  transition: opacity var(--transition-duration-slow) var(--ease-out);
}

@utility prologue-awaiting-flight {
  opacity: 0;
}

@utility glass-panel {
  position: relative;
  border: var(--spacing-pixel) solid transparent;
  background-color: color-mix(in oklch, var(--color-signature) 5%, oklch(from var(--color-chalk) l c h / var(--opacity-muted)));
  box-shadow: var(--shadow-standard);
  backdrop-filter: blur(var(--blur-mist));
  transition-property: background-color, border-color, box-shadow, opacity;
  transition-duration: var(--transition-duration-standard);
  transition-timing-function: var(--ease-out);

  &::before {
    @apply mask-border-solid;

    pointer-events: none;
    position: absolute;
    inset: 0;
    border-radius: inherit;
    padding: var(--spacing-pixel);
    opacity: var(--opacity-whisper);
    transition: var(--motion-dissolve);
    content: "";
    background: linear-gradient(to bottom, color-mix(in oklch, transparent, var(--color-signature) 40%), transparent 40%);
  }

  &[data-active="true"],
  &[data-expanded="true"] {
    background-color: color-mix(in oklch, var(--color-signature) 10%, oklch(from var(--color-chalk) l c h / var(--opacity-muted)));

    &::before {
      opacity: var(--opacity-solid);
      background: linear-gradient(to bottom, var(--color-signature), color-mix(in oklch, var(--color-signature), transparent 60%) 30%, transparent 80%);
    }
  }
}

@utility glass-input {
  position: relative;
  display: flex;
  width: 100%;
  border-radius: var(--radius-standard);
  background-color: color-mix(in oklch, var(--color-signature) 4%, oklch(from var(--color-chalk) l c h / var(--opacity-muted)));
  transition-property: background-color;
  transition-duration: var(--transition-duration-fast);
  transition-timing-function: var(--ease-out);

  &::before {
    @apply mask-border-solid;

    pointer-events: none;
    position: absolute;
    inset: 0;
    border-radius: inherit;
    padding: var(--spacing-pixel);
    opacity: var(--opacity-whisper);
    transition: var(--motion-dissolve);
    content: "";
    background: linear-gradient(to bottom, color-mix(in oklch, transparent, var(--color-signature) 40%), transparent 40%);
  }

  &:focus-within,
  &[data-expanded="true"] {
    background-color: color-mix(in oklch, var(--color-signature) 8%, oklch(from var(--color-chalk) l c h / var(--opacity-muted)));

    &::before {
      opacity: var(--opacity-solid);
      background: linear-gradient(to bottom, var(--color-signature), color-mix(in oklch, var(--color-signature), transparent 60%) 30%, transparent 80%);
    }
  }
}

@utility terminal-box {
  display: flex;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--radius-sharp);
  border: var(--spacing-pixel) solid color-mix(in oklch, var(--color-dev) 20%, transparent);
  background-color: oklch(from var(--color-chalk) l c h / var(--opacity-muted));
  text-align: left;
  font-family: var(--font-mono);
  backdrop-filter: blur(var(--blur-mist));
  transition-property: border-color, box-shadow;
  transition-duration: var(--transition-duration-standard);
  transition-timing-function: var(--ease-out);
}

/* --- Active Keyframes --- */

@keyframes noise-breathing {
  0%,
  100% {
    transform: translate(0, 0);
  }

  10% {
    transform: translate(-0.5%, -0.5%);
  }

  20% {
    transform: translate(-1%, 0.5%);
  }

  30% {
    transform: translate(0.5%, -1%);
  }

  40% {
    transform: translate(-0.5%, 1.5%);
  }

  50% {
    transform: translate(-1%, 0.5%);
  }

  60% {
    transform: translate(1.5%, -0.5%);
  }

  70% {
    transform: translate(0.5%, 1%);
  }

  80% {
    transform: translate(-0.5%, 0.5%);
  }

  90% {
    transform: translate(1%, -1%);
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@keyframes wing-item-slide-down {
  from {
    transform: translateY(-15px);
    opacity: 0;
  }

  to {
    transform: translateY(0);
    opacity: 1;
  }
}

/* --- View Transitions (Card Slots, Fractal Backdrop & Console) --- */

::view-transition-group(card-slot-ai),
::view-transition-group(card-slot-user),
::view-transition-group(card-slot-fractal),
::view-transition-group(entity-morph-fractal),
::view-transition-group(unified-console) {
  animation-duration: var(--transition-duration-slow);
  animation-timing-function: var(--ease-drawer);
}

::view-transition-group(card-slot-ai),
::view-transition-group(card-slot-user),
::view-transition-group(card-slot-fractal) {
  border-radius: var(--radius-standard);
  overflow: hidden;
}

::view-transition-old(card-slot-ai),
::view-transition-old(card-slot-user),
::view-transition-old(card-slot-fractal),
::view-transition-old(unified-console) {
  animation: none;
  opacity: 0;
  mix-blend-mode: normal;
}

::view-transition-new(card-slot-ai),
::view-transition-new(card-slot-user),
::view-transition-new(card-slot-fractal),
::view-transition-new(unified-console) {
  animation: none;
  opacity: 1;
  mix-blend-mode: normal;
  height: 100%;
  width: 100%;
}

/* Suppress conflicting layout/opacity transitions during view transitions */
:root.is-switching-view *,
:root.is-switching-view *::before,
:root.is-switching-view *::after,
:root[class*="is-profile-"] *,
:root[class*="is-profile-"] *::before,
:root[class*="is-profile-"] *::after,
html:active-view-transition *,
html:active-view-transition *::before,
html:active-view-transition *::after {
  transition: none;
  animation-duration: 0s;
}

/* --- 3D Profile Flip Transition --- */

:root.is-profile-opening-ai::view-transition-group(card-slot-ai),
:root.is-profile-closing-ai::view-transition-group(card-slot-ai),
:root.is-profile-opening-user::view-transition-group(card-slot-user),
:root.is-profile-closing-user::view-transition-group(card-slot-user),
:root.is-profile-opening-fractal::view-transition-group(card-slot-fractal),
:root.is-profile-closing-fractal::view-transition-group(card-slot-fractal),
:root.is-profile-opening-fractal::view-transition-group(entity-morph-fractal),
:root.is-profile-closing-fractal::view-transition-group(entity-morph-fractal) {
  z-index: var(--z-index-max);
}

:root[class*="is-profile-"]::view-transition-old(root),
:root[class*="is-profile-"]::view-transition-new(root) {
  animation-duration: var(--transition-duration-slow);
}

:root.is-profile-opening-ai::view-transition-old(card-slot-ai),
:root.is-profile-closing-ai::view-transition-old(card-slot-ai),
:root.is-profile-opening-user::view-transition-old(card-slot-user),
:root.is-profile-closing-user::view-transition-old(card-slot-user),
:root.is-profile-opening-fractal::view-transition-old(card-slot-fractal),
:root.is-profile-closing-fractal::view-transition-old(card-slot-fractal),
:root.is-profile-opening-fractal::view-transition-old(entity-morph-fractal),
:root.is-profile-closing-fractal::view-transition-old(entity-morph-fractal) {
  animation: var(--transition-duration-slow) var(--ease-drawer) both profile-flip-out;
  backface-visibility: hidden;
  height: 100%;
  width: 100%;
}

:root.is-profile-opening-ai::view-transition-new(card-slot-ai),
:root.is-profile-closing-ai::view-transition-new(card-slot-ai),
:root.is-profile-opening-user::view-transition-new(card-slot-user),
:root.is-profile-closing-user::view-transition-new(card-slot-user),
:root.is-profile-opening-fractal::view-transition-new(card-slot-fractal),
:root.is-profile-closing-fractal::view-transition-new(card-slot-fractal),
:root.is-profile-opening-fractal::view-transition-new(entity-morph-fractal),
:root.is-profile-closing-fractal::view-transition-new(entity-morph-fractal) {
  animation: var(--transition-duration-slow) var(--ease-drawer) both profile-flip-in;
  backface-visibility: hidden;
  height: 100%;
  width: 100%;
}

@keyframes profile-flip-out {
  0% {
    transform: perspective(1200px) rotateY(0deg);
    filter: drop-shadow(0 0 0 transparent);
    opacity: 1;
  }

  49.9% {
    transform: perspective(1200px) rotateY(90deg);
    filter: drop-shadow(0 0 calc(var(--spacing-unit) * 6) var(--color-frozen));
    opacity: 1;
  }

  50%,
  100% {
    transform: perspective(1200px) rotateY(90deg);
    filter: none;
    opacity: 0;
  }
}

@keyframes profile-flip-in {
  0%,
  50% {
    transform: perspective(1200px) rotateY(-90deg);
    filter: none;
    opacity: 0;
  }

  50.1% {
    transform: perspective(1200px) rotateY(-90deg);
    filter: drop-shadow(0 0 calc(var(--spacing-unit) * 6) var(--color-frozen));
    opacity: 1;
  }

  100% {
    transform: perspective(1200px) rotateY(0deg);
    filter: drop-shadow(0 0 0 transparent);
    opacity: 1;
  }
}

/* CardHover (Final Trinity): stepped hexagon optics, nautilus spiral, vesica eye lenses. */
@keyframes card-hover-hexagon-clockwise-twelve {
  0%,
  6% {
    rotate: 0deg;
  }
  9%,
  14% {
    rotate: 30deg;
  }
  17%,
  22% {
    rotate: 60deg;
  }
  25%,
  30% {
    rotate: 90deg;
  }
  33%,
  38% {
    rotate: 120deg;
  }
  41%,
  46% {
    rotate: 150deg;
  }
  49%,
  54% {
    rotate: 180deg;
  }
  57%,
  62% {
    rotate: 210deg;
  }
  65%,
  70% {
    rotate: 240deg;
  }
  73%,
  78% {
    rotate: 270deg;
  }
  81%,
  86% {
    rotate: 300deg;
  }
  89%,
  94% {
    rotate: 330deg;
  }
  97%,
  100% {
    rotate: 360deg;
  }
}

@keyframes card-hover-hexagon-counterclockwise-twelve {
  0%,
  6% {
    rotate: 0deg;
  }
  9%,
  14% {
    rotate: -30deg;
  }
  17%,
  22% {
    rotate: -60deg;
  }
  25%,
  30% {
    rotate: -90deg;
  }
  33%,
  38% {
    rotate: -120deg;
  }
  41%,
  46% {
    rotate: -150deg;
  }
  49%,
  54% {
    rotate: -180deg;
  }
  57%,
  62% {
    rotate: -210deg;
  }
  65%,
  70% {
    rotate: -240deg;
  }
  73%,
  78% {
    rotate: -270deg;
  }
  81%,
  86% {
    rotate: -300deg;
  }
  89%,
  94% {
    rotate: -330deg;
  }
  97%,
  100% {
    rotate: -360deg;
  }
}

@keyframes card-hover-hexagon-clockwise-six {
  0%,
  14% {
    rotate: 0deg;
  }
  18%,
  30% {
    rotate: 60deg;
  }
  34%,
  46% {
    rotate: 120deg;
  }
  50%,
  62% {
    rotate: 180deg;
  }
  66%,
  78% {
    rotate: 240deg;
  }
  82%,
  94% {
    rotate: 300deg;
  }
  97%,
  100% {
    rotate: 360deg;
  }
}

@keyframes card-hover-aperture-lock {
  0% {
    stroke-dashoffset: 100;
    opacity: 0;
  }
  22% {
    opacity: 0.7;
  }
  75% {
    stroke-dashoffset: -30;
    opacity: 0;
  }
  100% {
    stroke-dashoffset: -60;
    opacity: 0;
  }
}

@keyframes card-hover-process-scan {
  0%,
  10% {
    transform: translate(0px, 0px);
  }
  14%,
  26% {
    transform: translate(-2.3px, 0px);
  }
  30%,
  42% {
    transform: translate(2.3px, 0px);
  }
  46%,
  58% {
    transform: translate(-1.5px, -0.8px);
  }
  62%,
  74% {
    transform: translate(1.6px, 0.7px);
  }
  78%,
  100% {
    transform: translate(0px, 0px);
  }
}

@keyframes card-hover-iris-focus {
  0%,
  10% {
    transform: rotate(0deg) scale(1);
  }
  14%,
  26% {
    transform: rotate(60deg) scale(0.9);
  }
  30%,
  42% {
    transform: rotate(120deg) scale(1.06);
  }
  46%,
  58% {
    transform: rotate(180deg) scale(0.92);
  }
  62%,
  74% {
    transform: rotate(240deg) scale(1.04);
  }
  78%,
  100% {
    transform: rotate(360deg) scale(1);
  }
}

@keyframes card-hover-rotate-full {
  from {
    rotate: 0deg;
  }
  to {
    rotate: 360deg;
  }
}

@keyframes card-hover-transform-rotate-full {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes card-hover-spiral-ignite {
  0% {
    stroke-dashoffset: 100;
    opacity: 0;
  }
  22% {
    opacity: clamp(0, calc(0.75 * var(--card-hover-fractal-spiral-gain)), 0.95);
  }
  78% {
    stroke-dashoffset: -28;
    opacity: 0;
  }
  100% {
    stroke-dashoffset: -55;
    opacity: 0;
  }
}

@keyframes card-hover-gentle-breathe {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.045);
  }
}

@keyframes card-hover-lens-pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.035);
  }
}

@keyframes card-hover-wake-bloom {
  0% {
    transform: scale(0.35);
    opacity: 0;
  }
  24% {
    opacity: calc(0.46 * var(--card-hover-user-pulse-gain));
  }
  100% {
    transform: scale(2.8);
    opacity: 0;
  }
}

@keyframes card-hover-heartbeat-ripple {
  0% {
    transform: scale(0.5);
    opacity: 0;
  }
  18% {
    opacity: clamp(0, calc(0.32 * max(var(--card-hover-rest-opacity), 0.25) * var(--card-hover-user-pulse-gain)), 0.65);
  }
  100% {
    transform: scale(2.85);
    opacity: 0;
  }
}

@keyframes card-hover-aura-breathe {
  0%,
  100% {
    scale: 1;
  }
  50% {
    scale: 1.05;
  }
}

@keyframes card-hover-natural-blink {
  0%,
  91%,
  100% {
    transform: scaleY(1);
  }
  95% {
    transform: scaleY(0.12);
  }
}

/* Final Trinity text-scrim transitions on filled Storyboard and message cards. */
@utility card-hover-ai-scrim {
  transition:
    transform 360ms var(--ease-mech),
    opacity 260ms var(--ease-out);
}

@utility card-hover-fractal-character {
  display: inline-block;
  white-space: pre;
  will-change: transform, opacity;
  transition:
    transform 420ms var(--ease-drawer) 0ms,
    opacity 260ms var(--ease-out) 0ms;
}

@utility card-hover-fractal-summary {
  transition:
    transform 420ms var(--ease-drawer) 0ms,
    opacity 260ms var(--ease-out) 0ms;
}

@utility card-hover-user-character {
  display: inline-block;
  white-space: pre;
  will-change: transform, opacity, filter;
  transition:
    transform 420ms var(--ease-drawer) 0ms,
    opacity 280ms var(--ease-out) 0ms,
    filter 280ms var(--ease-out) 0ms;
}

@utility card-hover-user-summary {
  transition:
    transform 420ms var(--ease-drawer) 30ms,
    opacity 280ms var(--ease-out) 30ms,
    filter 280ms var(--ease-out) 30ms;
}

@media (hover: hover) {
  .group\/card:hover .card-hover-ai-scrim,
  .group\/card:focus-visible .card-hover-ai-scrim,
  .group\/card:has(:focus-visible) .card-hover-ai-scrim {
    transform: scaleX(0.45) translateY(-16px);
    opacity: 0;
  }

  .group\/card:hover .card-hover-fractal-character,
  .group\/card:focus-visible .card-hover-fractal-character,
  .group\/card:has(:focus-visible) .card-hover-fractal-character {
    transform: translate3d(var(--card-hover-character-offset-x, 0px), var(--card-hover-character-pull-y, -3em), 0)
      rotate(var(--card-hover-character-rotation, 120deg)) scale(0.08);
    opacity: 0;
    transition:
      transform 540ms var(--ease-drawer) var(--card-hover-character-delay, 0ms),
      opacity 320ms var(--ease-out) var(--card-hover-character-delay, 0ms);
  }

  .group\/card:hover .card-hover-fractal-summary,
  .group\/card:focus-visible .card-hover-fractal-summary,
  .group\/card:has(:focus-visible) .card-hover-fractal-summary {
    transform: translate3d(0, -48px, 0) scale(0.5);
    opacity: 0;
  }

  .group\/card:hover .card-hover-user-character,
  .group\/card:focus-visible .card-hover-user-character,
  .group\/card:has(:focus-visible) .card-hover-user-character {
    transform: translate3d(var(--card-hover-character-offset-x, 0px), -22px, 0) scale(1.12);
    opacity: 0;
    filter: blur(4px);
    transition:
      transform 480ms var(--ease-drawer) var(--card-hover-character-delay, 0ms),
      opacity 320ms var(--ease-out) var(--card-hover-character-delay, 0ms),
      filter 320ms var(--ease-out) var(--card-hover-character-delay, 0ms);
  }

  .group\/card:hover .card-hover-user-summary,
  .group\/card:focus-visible .card-hover-user-summary,
  .group\/card:has(:focus-visible) .card-hover-user-summary {
    transform: translate3d(0, -14px, 0) scale(1.03);
    opacity: 0;
    filter: blur(5px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .card-hover-ai-scrim,
  .card-hover-fractal-character,
  .card-hover-fractal-summary,
  .card-hover-user-character,
  .card-hover-user-summary {
    transition: none;
  }

  .group\/card:hover .card-hover-ai-scrim,
  .group\/card:focus-visible .card-hover-ai-scrim,
  .group\/card:has(:focus-visible) .card-hover-ai-scrim,
  .group\/card:hover .card-hover-fractal-character,
  .group\/card:focus-visible .card-hover-fractal-character,
  .group\/card:has(:focus-visible) .card-hover-fractal-character,
  .group\/card:hover .card-hover-fractal-summary,
  .group\/card:focus-visible .card-hover-fractal-summary,
  .group\/card:has(:focus-visible) .card-hover-fractal-summary,
  .group\/card:hover .card-hover-user-character,
  .group\/card:focus-visible .card-hover-user-character,
  .group\/card:has(:focus-visible) .card-hover-user-character,
  .group\/card:hover .card-hover-user-summary,
  .group\/card:focus-visible .card-hover-user-summary,
  .group\/card:has(:focus-visible) .card-hover-user-summary {
    transform: none;
    opacity: 1;
    filter: none;
  }
}

::view-transition-old(entity-morph-fractal),
::view-transition-new(entity-morph-fractal) {
  mix-blend-mode: normal;
  height: 100%;
  width: 100%;
  object-fit: cover;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }

  ::view-transition-group(*),
  ::view-transition-old(*),
  ::view-transition-new(*) {
    animation-duration: 0.01ms !important;
  }
}

@media (prefers-reduced-transparency: reduce) {
  .glass-panel,
  .glass-input {
    backdrop-filter: none;
    background-color: color-mix(in oklch, var(--color-signature) 6%, var(--color-chalk));
  }

  .glass-panel[data-active="true"],
  .glass-panel[data-expanded="true"],
  .glass-input[data-expanded="true"] {
    background-color: color-mix(in oklch, var(--color-signature) 12%, var(--color-chalk));
  }
}

@media (pointer: coarse) {
  textarea,
  input,
  select {
    font-size: 16px !important;
  }
}
```

## Do's and Don'ts

- **Do**: Reference tokens defined in frontmatter (or Tailwind utilities compiled from them) instead of hardcoded colors, shadows, or radii.
- **Do**: Preserve depth hierarchy through tinted `--shadow-*` tokens, XOR masked borders, and glassmorphic translucency.
- **Do**: Keep interactive control transitions under 300ms using `--ease-out` / `--ease-in-out` and `--scale-sink` (`0.97`).
- **Don't**: Use `ease-in` on UI transitions or bouncy springs on interactive controls.
- **Don't**: Paint pure `#000` shadows for elevation drops; use `--color-bg-gradient-1` tinted shadows so depth blends into the midnight palette.
- **Don't**: Mix `view-transition-name` with Svelte transition directives (`transition:`, `in:`, `out:`) on the same DOM node.
- **Don't**: Edit generated outputs (`src/media/design.css`, `src/utils/tokens.js`) by hand; always edit `DESIGN.md` and run `pnpm run design:sync`.
- **Do**: Use bare `<h1>`–`<h6>` for headings and one of the four `type-*` utilities (`type-body`, `type-interact`, `type-uppercase-label`, `type-data`) for non-heading UI text.
- **Do**: Nest `<input>` / `<textarea>` inside `<h1>`–`<h6>` or `<p>` for inline edit modes so typography inherits automatically with zero class duplication.
- **Don't**: Hand-assemble raw typography stacks (`font-*` + `tracking-*` + `leading-*` + `uppercase`) in Svelte templates, override `h1`–`h6` with font/size utilities, or apply `type-*` to layout wrappers.
- **Don't**: Use `font-display` outside `StoryboardTitle.svelte`, or write inline `style="font-..."` / scoped `<style>` font declarations in Svelte components.
