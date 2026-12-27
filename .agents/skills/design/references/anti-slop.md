# Anti-Slop Frontend Craft & Taste Guide

Taste laws, hierarchy mechanics, and bias corrections preventing generic, noisy, or low-contrast interfaces across RPGlitch views. Visual target dials (`4–5 / 10` layout variance, `5–6 / 10` motion intensity, `8–9 / 10` visual density) are anchored in [SKILL.md](../SKILL.md).

---

## 1. Color, Surface Depth & Contrast Discipline

- **Obsidian Base & Exempted Stage Gradients**: Ban gratuitous purple/neon glows and arbitrary rainbow meshes. Ground views in [DESIGN.md](../../../../DESIGN.md) OKLCH bases (`--color-chalk`, `--color-gunmetal`, `--color-frozen`) paired with `--color-frisk` / `--color-white` foreground text. _(Exception: the four-stop abyssal backdrop `--color-bg-gradient-1` through `--color-bg-gradient-4` and `--shadow-signature-glow` defined in `DESIGN.md` are canonical.)_
- **Background-Only Scope (`--color-bg-gradient-*`)**: Never reference `--color-bg-gradient-1..4` outside the root application background; use `--color-chalk` or `--color-gunmetal` for component wells, backdrops, and overlays.
- **Single-Entity Accent Scope**: Within a single character or fractal container, anchor accents to `--color-signature` (mixed via `color-mix(in oklch, var(--color-signature) 10%, oklch(from var(--color-chalk) l c h / var(--opacity-muted)))` for readable wells) rather than introducing unrelated tertiary accents. Reserve `--color-dev` (`--color-teal`) strictly for developer telemetry (`DevWing.svelte`, prompt brackets, and ledger diagnostics).
- **Accessible Contrast (`>= 4.5:1` / `>= 3.0:1`)**: Normal text must clear `4.5:1` and large text / UI borders / icons must clear `3.0:1`. High-luminance `signatures` (`--color-yellow`, `--color-lime`, `--color-rose`) fail contrast under white text—keep text-bearing signature containers translucent over dark obsidian wells (or behind dark scrims), or pair solid bright fills with dark `--color-chalk` ink. Watch muted opacity utilities (`text-frisk/50`, `placeholder:opacity-60`) over dark glass so secondary copy stays legible.
- **Never Rely on Color Alone**: Pair semantic states (active toggles, errors, dynamics deltas) with a non-color cue such as an icon, status dot, or explicit `+`/`-` prefix.
- **Dark-Mode Tonal Stepping & Tinted Shadows**: Dark drop shadows barely register against obsidian surfaces. Communicate elevation primarily through subtle OKLCH lightness stepping (closer panels slightly lighter, inset wells slightly darker) paired with top-down `mask-border-solid` rim light and `--color-chalk`-tinted shadows (`--shadow-ghost`, `--shadow-standard`, `--shadow-ambient`, `--drop-shadow-standard`). Never paint pure `#000` drop shadows.

---

## 2. Visual Hierarchy & Information Restraint

- **Emphasize by De-Emphasizing Siblings**: When a primary element fails to stand out, soften competing siblings (muted color, lower contrast, removed background fill) before making the target brighter or louder.
- **Labels Are a Last Resort (Data Display)**: Omit `Label: Value` stacks whenever format or placement speaks for itself, combine ambiguous numbers with their unit (`12 turns`, `3 entities`), and subordinate required dashboard labels so the value dominates. Only invert label > value contrast on dense key-lookup spec sheets.
- **Balance Surface Area**: Lower contrast slightly on heavy solid icons sitting beside text so they do not visually overpower the label; when a `1px` divider feels too faint, thicken it to `2px` in the same soft color rather than making it harshly brighter.
- **Action Hierarchy & Quiet Destructive Controls**: Allow at most one bold primary action per view. Style non-primary destructive actions (`Delete`, `Discard`) as quiet secondary/ghost controls at rest (turning red on hover) and reserve solid danger red strictly for the confirmation dialog where deletion is the primary action—paired with explicit verb-noun labels (`Delete story` / `Keep story`, never Yes/No/OK) and mandatory initial keyboard focus on the non-destructive Cancel/Keep action.
- **Single Canonical Verb & Concise Actions**: Never show synonymous action buttons in the same view (pick one canonical verb such as `Delete` or `Confirm`). Keep button labels concise (`<= 2–3` words) so primary controls stay single-line across desktop and `< 48rem` views.
- **First-Run Empty States**: When a collection is empty (`StoryLibrary`, `CardHand`, logs), hide inert tabs, search inputs, and filter bars, and present one focused invitation with a single clear primary CTA.

---

## 3. Typography & Alignment Craft

- **Explicit Font Role Assignment**: Do not swap fonts arbitrarily for `"narrative flavor"`:
  - `--font-sans` (`"Inter"`): Default UI copy, interactive chrome, and narrative dialogue.
  - `--font-heading` (`"Ubuntu"`): Structural headings `h1`–`h5` and watermark initials.
  - `--font-display` (`"Satisfy"`, cursive): Atmospheric story titles (`StoryboardTitle.svelte`) only.
  - `--font-mono` (`"JetBrains Mono"`): Structural eyebrows (`h6`, `type-uppercase-label`), prompt brackets (`[KEY: VALUE]`), telemetry counters, and `type-data`.
- **Measure & Text Alignment**: Keep sustained prose columns constrained to `50–75` real characters (`~58–65ch` calibrated, since `1ch` equals `"0"` and runs wider than average lowercase) with `line-height: 1.5–1.6` (`1.6–1.7` wider), `>= 16px` body/input text, and `font-weight >= 400` on dark grounds. Never center-align paragraphs longer than `2–3` lines, and right-align stacked numeric columns (`text-right tabular-nums`) so digits align by place value without jitter.
- **Baseline Alignment (`items-baseline`)**: When mixing distinct font sizes on one horizontal row (e.g., heading + smaller `type-data` metadata), align with `items-baseline` rather than `items-center`. Keep `items-center` for icon + single-line label and `items-start` for avatar + multi-line wrapped copy.
- **Descender Clearance (`pb-tight`)**: Preserve vertical clearance on tight headings or single-line labels inside `overflow-hidden` bounds so descenders (`y, g, j, p, q`) do not clip.
- **Eyebrow Restraint**: Limit decorative uppercase eyebrows above headings to at most `1` per `3` panels; compact monospace field labels inside dense `VISUAL_DENSITY: 8–9` telemetry inspectors (`DevWing.svelte`, `ChatBubble.svelte`) are structural labels, not decorative eyebrows.

---

## 4. Spacing, Media & Layout Integrity

- **Unambiguous Proximity**: Outer spacing between unrelated groups must strictly exceed inner spacing inside each group (e.g., `gap-tight` inside a field group, `gap-standard` between groups—never equal gaps at both levels).
- **Non-Proportional Mobile Scaling**: Shrink large headlines faster than body copy on mobile (`1.5x–1.7x` ratio instead of desktop `2.5x`) and scale button padding disproportionately across size variants rather than multiplying linearly.
- **Locked 3-Stop Radii (`sharp` / `tight` / `standard`)**: Use `rounded-sharp` (`4px`) for micro controls/code/terminal boxes, `rounded-tight` (`8px`) for medium nested controls/thumbnails/tips, and `rounded-standard` (`16px`) for top-level cards/modals/menus (`rounded-full` for pills/dots, `rounded-none` for full-bleed mobile).
- **Media Bleed Guard & Native Icon Scale**: Frame user-uploaded and AI-generated portraits (`Avatar.svelte`) with fixed dimensions, `object-cover`, and a subtle inset inner hairline overlay (`pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/10`) so dark artwork separates cleanly from `--color-chalk` cards. Keep `16–24px` icons near native size inside a tinted container rather than scaling them `3–4x`.
- **Content-Matched Layouts & Viewport Stability**: Render only as many grid tiles as real data requires, constrain standalone forms/dialogs with `max-w-*` inside the 12x12 stage grid, and prefer `min-h-dvh` over `h-screen`.
- **Motion Jurisdiction**: All `:active` press reflexes (`active:scale-sink`), durations (`duration-fast`, `duration-standard`), easing curves (`ease-out`, `ease-in-out`, `ease-drawer`), and View Transition choreography live exclusively in [motion/SKILL.md](../../motion/SKILL.md).
- **No `!` Overrides for `style:*` Cleanup**: Prefer Tailwind classes over static/boolean `style:*` bindings, but keep `style:<prop>` rather than introducing `!` (`!important`) to override responsive base classes—or when beating third-party inline `style` (`{...wrapperProps}`, `normalize.css`).
