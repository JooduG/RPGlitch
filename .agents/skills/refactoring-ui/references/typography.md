# Typography Reference

Distilled operational rules from **Refactoring UI** Chapter 4 (Designing Text).

## 1. Hand-Crafted Type Scale (No Modular Ratios, No `em`)

Avoid mathematical modular scales (e.g., `4:5` major third on `16px` yields fractional `31.25px`, `39.063px`, `48.828px` with inconsistent browser subpixel rounding and missing mid-range UI steps). Use a discrete hand-crafted scale in **`rem` or `px` only** (11-step **Refactoring UI** scale documented in companion references to complement PDF p. 105):

| Token         |  `px`  | `rem` (16px root) | Typical UI Role                                       |
| :------------ | :----: | :---------------: | :---------------------------------------------------- |
| `--text-xs`   | `12px` |     `0.75rem`     | Compact metadata, badges, dashboard sub-labels        |
| `--text-sm`   | `14px` |    `0.875rem`     | Dense UI controls, table cells, secondary helper copy |
| `--text-base` | `16px` |      `1rem`       | Standard body text, inputs, quiet section titles      |
| `--text-lg`   | `18px` |    `1.125rem`     | Lead paragraphs, emphasized card titles               |
| `--text-xl`   | `20px` |     `1.25rem`     | Sub-headings, prominent KPIs                          |
| `--text-2xl`  | `24px` |     `1.5rem`      | Page titles, modal headings, mobile hero titles       |
| `--text-3xl`  | `30px` |    `1.875rem`     | Section display titles, large metrics                 |
| `--text-4xl`  | `36px` |     `2.25rem`     | Feature headlines                                     |
| `--text-5xl`  | `48px` |      `3rem`       | Desktop hero headlines                                |
| `--text-6xl`  | `60px` |     `3.75rem`     | Editorial display banners                             |
| `--text-7xl`  | `72px` |     `4.5rem`      | High-impact marketing display                         |

**Why `em` is banned for `font-size`:** `em` compounds relative to the parent's computed `font-size`. A child set to `0.875em` inside a `1.25em` (`20px`) container computes to `17.5px`—silently escaping your type scale. Reserve `em` strictly for `max-width` paragraph measure and `letter-spacing`.

## 2. Font Selection Heuristics

1. **Default safe UI choice:** Neutral sans-serif or native system font stack:

   ```css
   font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans", Ubuntu, Cantarell, "Helvetica Neue", sans-serif;
   ```

2. **Quality filter (5+ weights / 10+ styles):** Well-crafted families ship with at least 5 weights (10+ styles including italics). Filtering directories like Google Fonts to 10+ styles eliminates ~85% of low-craft options immediately.
3. **Legibility at UI sizes:** Choose faces with tall x-height and open default letter-spacing for body/UI copy. Never use condensed display fonts with short x-heights for small interface text.
4. **Expressive serifs or display faces:** Sort by popularity or inspect respected production design systems when selecting non-neutral personality typefaces.

## 3. Measure, Alignment, and Line-Height Coupling

- **Optimal paragraph width (measure):** Strictly **`45–75` characters per line** (`max-width: 20em` to `35em`, or `45ch–70ch`). Even when an article mixes paragraphs with full-width images, code blocks, or tables, keep the prose column constrained to `≤35em` while letting wider media expand independently.
- **Baseline, not vertical center:** When mixing distinct font sizes on a single horizontal row (e.g., `24px` card title on the left and `14px` action links on the right, or a currency symbol beside a price), align with `align-items: baseline` rather than `center`. The shared typographic baseline provides an immediate optical anchor.
- **Proportional and inverse `line-height` rules:**
  - **Inversely proportional to font size:** Small body text (`12–16px`) requires taller leading (`1.5–1.75`) so the eye tracks line returns reliably; large display headlines (`36–72px`) need almost none (`1.0–1.2`).
  - **Directly proportional to line length:** Narrow columns can sit comfortably near `1.4–1.5`; wide paragraphs approaching or exceeding 75 characters require up to `1.75–2.0` to prevent double-reading or skipping lines.

## 4. Links, Alignment, and Letter-Spacing

- **Not every link needs bright brand color:** Inline links inside prose must stand out clearly (distinct color and/or underline). In link-heavy navigation lists, cards, or index tables, differentiate links subtly via darker neutral text or `600` weight; let ancillary links reveal color or underline only on `:hover` / `:focus-visible`.
- **Readability-first text alignment:**
  - Left-align default prose in LTR languages.
  - **Never center-align text exceeding 2–3 lines.** If one item in a centered feature grid wraps to 4+ lines, either rewrite the copy shorter or switch the entire block to left-aligned.
  - **Right-align numbers in tables** (`text-align: right; font-variant-numeric: tabular-nums;`) so decimal points and magnitudes stack vertically for instant scanning.
  - **Always enable hyphenation on justified copy:** Whenever using `text-align: justify` (e.g., print-style editorial columns), pair it with `hyphens: auto` and a valid HTML `lang` attribute to eliminate awkward river gaps.
- **Targeted `letter-spacing` adjustments:** Leave body copy at `0` (trust the typeface designer). Apply only two deliberate adjustments:
  1. **Tighten headlines (`-0.015em` to `-0.03em`)** when repurposing a wide-tracked UI body family (like Open Sans) at large headline sizes. Never do the reverse (widening a display font for body text fails).
  2. **Widen all-caps text (`+0.05em` to `+0.1em`)** whenever `text-transform: uppercase` is used, because uniform capital heights eliminate lowercase ascender/descender shape recognition cues.
