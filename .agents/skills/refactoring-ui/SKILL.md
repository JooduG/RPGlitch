---
name: refactoring-ui
description: >-
  Applies tactical visual-design, UI refactoring, and design-system principles from Refactoring UI (hierarchy, non-linear spacing, hand-crafted typography, HSL 9-shade palettes, WCAG contrast, two-part elevation shadows, image legibility, and component polish). Use whenever designing, building, styling, reviewing, or refactoring web or app UIs, HTML/CSS/Tailwind components, design tokens, dashboards, forms, tables, or modals - even if the user only says "make this look better", "clean up the layout", or "fix visual hierarchy". Do NOT use for backend logic, non-UI copywriting, database schemas, or raw SVG illustration authoring.
---

# Refactoring UI

Design, build, and refactor web and application interfaces using constrained token systems, deliberate visual hierarchy, perceptual HSL color math, and deterministic accessibility auditing.

## Operating Modes

Select the workflow matching the user's request before editing code.

### Build Mode (New Page, Component, or Feature)

1. Start with one core functional feature, never the outer navigation shell.
2. Establish structural hierarchy in grayscale first using spacing, weight, and contrast before introducing brand color.
3. Commit to a single design personality across four levers: typeface family, base hue family, corner radius (`0px` formal, `2–6px` neutral, `8–16px` playful - never mix square and large rounded), and microcopy register.
4. Adopt the constrained token system in `assets/tokens.css` or `assets/tokens.json` (or map to the project's existing design tokens) before writing component styles.
5. Ship the smallest useful version first; omit unbuilt "nice-to-have" chrome and prioritize the empty state for user-generated views.

### Refactor / Audit Mode (Cluttered, Flat, Inconsistent, or Inaccessible UI)

1. Run `scripts/audit-ui-tokens.py lint-css <file>` to surface mechanical anti-patterns immediately.
2. Audit visual hierarchy first: identify the single primary element or action, then de-emphasize competing secondary and tertiary elements via softer color, lower weight, or removed background fills.
3. Replace arbitrary pixel values with constrained spacing and type scales, eliminate redundant labels and excess borders, and verify WCAG 2.1 contrast ratios programmatically.
4. Present concrete code diffs paired with concise rationale referencing the specific failure mode fixed.

## Progressive Disclosure Routing

Read only the reference files required for the active task; never load all references up front:

| Task Condition | Read File |
| :-- | :-- |
| New feature kickoff, personality selection, hierarchy triage, labels, button/destructive action priority, icon or border weight balance | `references/workflow-and-hierarchy.md` |
| Page width, fixed vs. fluid grid decisions, mobile-first sizing, form columns, proximity grouping, responsive scaling | `references/layout-and-spacing.md` |
| Font selection, hand-crafted type scale, line length, baseline alignment, proportional line-height, links, table numbers, letter-spacing | `references/typography.md` |
| Building 9-shade HSL palettes, saturation decay, HSP hue rotation, cool/warm greys, WCAG contrast flipping or dark-panel text | `references/color-and-accessibility.md` |
| Raised/inset light physics, 5-level two-part shadows, hero photo overlays, icon/screenshot sizing, user-uploaded avatars, empty states, border removal | `references/depth-images-and-polish.md` |
| Concrete Before -> After transformations for cards, data tables, settings forms, colored alerts, destructive modals, or empty states | `references/component-refactoring-patterns.md` |
| Bootstrapping or normalizing CSS custom properties or JS/Tailwind token configs | `assets/tokens.css` or `assets/tokens.json` |

## Non-Negotiable Guardrails (Low Freedom)

Enforce these rules unless the user's existing design system explicitly mandates otherwise:

1. **Hierarchy via 3 levers, never size alone:** Use at most two UI font weights (`400`/`500` regular, `600`/`700` bold; never `<400` in UI controls) and three text contrast tiers (dark primary, grey secondary, lighter grey tertiary). Never let semantic `<h1>`–`<h6>` tags dictate visual font size.
2. **No grey or low-opacity white text on colored surfaces:** On colored panels, hand-pick a solid lighter/darker color sharing the background hue (or rotate hue up to `30°` toward `60°`/`180°`/`300°`) rather than using grey or `rgba(255,255,255,0.6)`.
3. **Constrained scales only:** Use the non-linear 16px spacing scale (`4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 640, 768px`; steps ≥25% apart) and hand-crafted type scale (`12, 14, 16, 18, 20, 24, 30, 36, 48, 60, 72px`). Never use `em` for `font-size` (nested `em` drifts off-scale); use `rem` or `px`.
4. **Unambiguous proximity:** Space between unrelated groups must strictly exceed space inside each group (stacked form groups, section headings, bullets, horizontal icon-value pairs).
5. **Typography legibility locks:** Constrain body paragraphs to `45–75` characters (`20–35em`), align mixed inline sizes by `baseline`, left-align blocks longer than `2–3` lines, right-align numeric table columns, pair `text-align: justify` with `hyphens: auto`, and add positive `letter-spacing` (`0.05em–0.08em`) whenever using `text-transform: uppercase`.
6. **Color and WCAG 2.1 locks:** Define colors in HSL, avoid pure `#000000`, enforce `≥4.5:1` for normal text and `≥3.0:1` for large text (`≥18pt` / `≥14pt` bold) and UI components, cap hue rotation and background gradients at `≤30°`, and never communicate state via color alone.
7. **Hierarchy-first actions:** Reserve bold solid fills for the single primary action. Style non-primary destructive actions as secondary or tertiary; apply solid danger red only inside the confirmation dialog where deletion is primary.
8. **Avoid AI-default clichés:** Do not default to identical rounded SaaS cards with uniform `rgba(0,0,0,.1)` shadows, ALL-CAPS eyebrow labels above every heading, or trailing `→` arrows on every button. Remember: labels are a last resort-omit them whenever format or context already communicates meaning.

## Deterministic Verification Loop

Before finalizing any stylesheet, token palette, or UI refactor, run `scripts/audit-ui-tokens.py` (Python 3.10+, zero external dependencies; JSON on `stdout`, diagnostics on `stderr`, exit `0` pass / `1` failure / `2` usage error):

```bash
# 1. Audit CSS/SCSS anti-patterns (strict fails on warnings and errors)
python3 scripts/audit-ui-tokens.py lint-css path/to/styles.css --strict

# 2. Verify WCAG 2.1 contrast (supports alpha compositing + auto-remediations)
python3 scripts/audit-ui-tokens.py contrast --fg "hsl(183, 70%, 84%)" --bg "hsl(183, 76%, 24%)" --level normal

# 3. Inspect HSP perceived brightness and <=30° hue-rotation targets
python3 scripts/audit-ui-tokens.py hsp --color "hsl(50, 96%, 55%)"

# 4. Validate custom spacing scales (>=25% ideal, >=20% hard floor)
python3 scripts/audit-ui-tokens.py check-scale --values "4,8,12,16,24,32,48,64,96"

# 5. Synthesize a 9-shade (100-900) HSL palette with saturation boost & <=30° hue shift
python3 scripts/audit-ui-tokens.py generate-palette --base "hsl(211, 80%, 48%)" --name primary
```

If any check returns exit code `1`, apply the returned remediation, re-run until exit `0`, and inspect visually if a browser/preview tool is available.

## Gotchas

- **Existing project tokens win:** When refactoring inside a codebase using Tailwind, Material, or custom CSS variables, snap values to the repository's closest existing tokens rather than injecting a conflicting second token system.
- **Dense dashboards are an intentional whitespace exception:** Start with generous whitespace by default, then intentionally tighten spacing when high information density (trading terminals, sports scoreboards, observability tables) is the explicit user goal.
- **Green and yellow luminance traps:** Pure green (`120°`) and yellow (`60°`) have far higher WCAG luminance than blue (`240°`); never assume `L=40–50%` passes `4.5:1` with white text-always run `contrast` or flip to dark `900` text on light `100` tint.
- **User-uploaded media needs containment and bleed guards:** Always pair fixed aspect-ratio containers (`object-fit: cover`) with a subtle inset box shadow (`inset 0 0 0 1px hsla(211, 44%, 14%, 0.10)`) so white-background user photos do not bleed into white cards.

## When Not to Use

- Do not activate for backend API architecture, SQL/database modeling, build tooling, algorithmic debugging, non-UI copywriting, or bespoke vector/SVG illustration work.
- For open-ended editorial art direction or bespoke creative landing pages where an opinionated brand manifesto is needed before layout engineering, pair with or defer aesthetic direction to a dedicated creative-direction brief while retaining this skill for structural craft and accessibility verification.
