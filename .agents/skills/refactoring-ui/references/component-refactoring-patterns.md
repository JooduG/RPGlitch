# Component Refactoring Patterns (Before -> After)

Concrete structural and CSS transformations distilled from **Refactoring UI**'s worked examples. Load when refactoring specific UI primitives.

## 1. Product / Tour / Pricing Card

- **Common Failure (Before):** Equal `400` weight across title, description, price, and disclaimer; hierarchy forced entirely via extreme font sizes (`30px` title, `24px` price, `16px` body, `14px` footnote); arbitrary `13px/21px/26px` padding; redundant `In stock: 12` label; hard borders separating every row.
- **Refactored Transformation (After):**
  - Reduce title from bloated `30px` regular to `24px` (`--text-2xl`) `font-weight: 700` in `--color-grey-900`.
  - De-emphasize body copy in `--color-grey-700` (`16px`, `400`) and footnote disclaimer in `--color-grey-600` (`14px`, `400`)—readable without shrinking to `11px`.
  - Combine label and value (`12 left in stock`, `$17 / person`) and style pricing with `font-weight: 700` (`18–24px`).
  - Snap all padding/gaps strictly to `--space-3` (`12px`) inside groups and `--space-6` (`24px`) around groups; replace outer `1px` border with `--shadow-1` on a `--color-grey-100` page background.

## 2. Information-Dense Portfolio / Data Table

- **Common Failure (Before):** Wall of uniform black text across KPI summary, tabs, and rows; verbose ungrouped columns (`Name`, `Description`, `Gain/Loss $`, `Gain/Loss %`); left-aligned numbers; equal-weight `Buy` and `Sell` buttons on every row.
- **Refactored Transformation (After):**
  - Elevate top KPI figures (`$16,412.92` at `24–30px` bold `--color-grey-900`) under quiet secondary uppercase labels (`12px`, `letter-spacing: 0.06em`, `--color-grey-600`).
  - Merge non-sortable identity columns: stack bold ticker (`TDB900`, `600`, `--color-grey-900`) over muted fund name (`TD CDN INDX`, `12px`, `--color-grey-600`).
  - Right-align all numeric columns with `font-variant-numeric: tabular-nums`; pair positive/negative gain colors (`--color-success-700` / `--color-danger-700`) with explicit `+`/`-` prefixes or directional chevrons so color is never the sole cue.
  - Replace heavy row borders with subtle `--color-grey-200` hairlines or alternating `--color-grey-100` zebra tints; style row actions as compact tertiary/secondary controls.

## 3. Account Settings / Billing Form

- **Common Failure (Before):** Giant `24px` `<h1>` section titles stealing focus; full-width `1000px` inputs stretched across desktop; equal `20px` margin below labels and below inputs (ambiguous grouping); browser-default checkboxes and radios.
- **Refactored Transformation (After):**
  - Keep semantic `<h1>`/`<h2>` tags, but style section headings at `16–18px` (`600`) paired with muted helper copy in a left column (`1/3` width) alongside a `max-width: 512px` form column (`2/3` width).
  - Enforce unambiguous proximity: `margin-bottom: 8px` (`--space-2`) between `<label>` and `<input>`, `margin-bottom: 24px` (`--space-6`) between form groups.
  - Give inputs a subtle inset depth cue (`--shadow-inset`) and replace default checkboxes/radios with brand-colored controls (or selectable cards for plan selection).

## 4. Colored Alert Banner & Dark Brand Panel

- **Common Failure (Before):** Saturated dark-blue or red full-width alert banner screaming louder than the page CTA, OR neutral grey (`hsl(0,0%,78%)`) / washed-out `rgba(255,255,255,0.55)` secondary text on a colored panel failing WCAG `4.5:1`.
- **Refactored Transformation (After):**
  - **Standard alert (Flipped Contrast):** Use light tinted fill (`--color-warning-100` / `--color-danger-100`), a `4px` left accent border (`--color-warning-500` / `--color-danger-500`), a leading semantic icon, and dark same-hue text (`--color-warning-900` / `--color-danger-900`, contrast `>10:1`).
  - **Dark colored panel:** Render primary copy in `#ffffff` and secondary metadata in a solid same-hue light tint rotated slightly toward the nearest bright peak (e.g., `--color-primary-200` on `--color-primary-900`, `12.37:1`; verified via `scripts/audit_ui_tokens.py contrast`).

## 5. Multi-Action Toolbar & Destructive Confirmation Modal

- **Common Failure (Before):** `Delete Listing` (solid red), `Edit` (solid yellow/blue), and `Publish` (solid green) all competing at equal visual loudness on the main listing page.
- **Refactored Transformation (After):**
  - Main view: `Publish` = **Primary** (solid `--color-primary-600`, white text); `Edit` = **Secondary** (outline `--color-grey-300` border, `--color-grey-800` text); `Delete Listing` = **Tertiary** (subtle link style, turning `--color-danger-600` on hover).
  - Confirmation modal (`--shadow-5` over translucent backdrop): `Deactivate / Delete` becomes the single **Primary** solid `--color-danger-600` button (`5.79:1` with white text), paired with a calm **Secondary** `Cancel` button.

## 6. First-Run Empty State

- **Common Failure (Before):** Empty data table displaying header columns, disabled sort arrows, unused search/filter controls, and tiny centered grey text reading `"No records found."`
- **Refactored Transformation (After):**
  - Hide tabs, filters, and table headers completely while item count is zero.
  - Center a constrained (`max-width: 384px`) invitation block containing a crisp contextual illustration or icon inside a tinted `64px` shape, a short encouraging headline (`20px`, `700`), a 1–2 line plain-language explanation (`16px`, `--color-grey-700`), and one unmistakable Primary CTA button (`Create your first contact`).
