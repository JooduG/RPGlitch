# Layout and Spacing Reference

Distilled operational rules from **Refactoring UI** Chapter 3 (Layout and Spacing).

## 1. Whitespace Subtraction Workflow

- **Start with too much white space, then subtract.** Adding margin bit-by-bit stops at the bare minimum needed to look "not broken." Over-allocating space first and tightening inward produces genuinely breathable layouts because what looks slightly excessive on an isolated component reads as balanced in a full view.
- **Deliberate dense-UI exception:** Compact layouts are justified when high at-a-glance density is the primary user task (financial holdings tables, live game stats, telemetry dashboards). Density must be an explicit architectural choice, never accidental cramping.

## 2. Canonical Non-Linear Spacing & Sizing Scale (16px Base)

Linear multiples of `4px` fail at larger dimensions (`500px -> 520px` is only `+4%`, imperceptible). Adjacent steps should increase by roughly **≥25%** so every step looks visibly distinct:

| Token         | Value (`px`) |   `rem`   | Base-16 Factor | Step Jump | Primary Use                                    |
| :------------ | :----------: | :-------: | :------------: | :-------: | :--------------------------------------------- |
| `--space-1`   |    `4px`     | `0.25rem` |    `0.25x`     |     —     | Micro icon gaps, tight badge padding           |
| `--space-2`   |    `8px`     | `0.5rem`  |     `0.5x`     | `+100.0%` | Inline control gaps, compact inner spacing     |
| `--space-3`   |    `12px`    | `0.75rem` |    `0.75x`     | `+50.0%`  | Label-to-input gap, compact button Y-padding   |
| `--space-4`   |    `16px`    |  `1rem`   |      `1x`      | `+33.3%`  | Default element gap, standard button X-padding |
| `--space-6`   |    `24px`    | `1.5rem`  |     `1.5x`     | `+50.0%`  | Card padding, stacked form-group separation    |
| `--space-8`   |    `32px`    |  `2rem`   |      `2x`      | `+33.3%`  | Sub-section separation, spacious card padding  |
| `--space-12`  |    `48px`    |  `3rem`   |      `3x`      | `+50.0%`  | Major section spacing                          |
| `--space-16`  |    `64px`    |  `4rem`   |      `4x`      | `+33.3%`  | Page hero/block separation                     |
| `--space-24`  |    `96px`    |  `6rem`   |      `6x`      | `+50.0%`  | Marketing band padding                         |
| `--space-32`  |   `128px`    |  `8rem`   |      `8x`      | `+33.3%`  | Large media/panel sizing                       |
| `--space-48`  |   `192px`    |  `12rem`  |     `12x`      | `+50.0%`  | Compact sidebar / thumbnail containers         |
| `--space-64`  |   `256px`    |  `16rem`  |     `16x`      | `+33.3%`  | Standard fixed sidebar width                   |
| `--space-96`  |   `384px`    |  `24rem`  |     `24x`      | `+50.0%`  | Narrow modal / login card width                |
| `--space-128` |   `512px`    |  `32rem`  |     `32x`      | `+33.3%`  | Optimal focused form / modal `max-width`       |
| `--space-160` |   `640px`    |  `40rem`  |     `40x`      | `+25.0%`  | Narrow content container (checkout, prose)     |
| `--space-192` |   `768px`    |  `48rem`  |     `48x`      | `+20.0%`  | Tablet breakpoint / medium workspace container |

_Verification note:_ Validate custom scales via `python3 scripts/audit_ui_tokens.py check-scale --values "..."` (flags `<25%` as warning and `<20%` as hard fail, cleanly permitting the canonical `640 -> 768px` stop).

## 3. Container Sizing and Avoiding Canvas Bloat

1. **You do not have to fill a 1400px screen.** If an invoice summary or checkout view communicates clearly at `600px`, constrain it to `600px`. Excess horizontal spread slows scanning.
2. **Decouple section widths.** A full-width top navigation bar does not force a centered login card or settings form to stretch full-width.
3. **Shrink the canvas first.** Design complex responsive views at `~400px` mobile width first; expanding upward reveals only the minimal adjustments needed on desktop.
4. **Use two columns to balance narrow forms on wide pages.** Instead of stretching inputs to awkward widths, place section titles and explanatory helper copy in a left column (~1/3) and the form controls in a right column (~2/3).

## 4. Grids Are Overrated (Fixed vs. Fluid Sizing)

- **Do not make fixed-purpose components percentage-fluid.** Giving a sidebar `25%` (`3/12` columns) causes it to bloat uselessly on ultrawide monitors and truncate text on narrow screens. Assign a **fixed width** (e.g., `240px–256px`) to the sidebar and let the main content pane `flex: 1` with its own internal grid. Apply the same rule to avatars and media thumbnails inside cards.
- **Use `max-width`, not shrinking column spans.** Assigning a login card 6/12 columns on desktop and 8/12 columns on medium screens creates an absurd breakpoint jump where the card becomes **wider** on a smaller viewport. Set `width: 100%; max-width: 500px;` so the card holds its ideal width until the screen genuinely forces it narrower.

## 5. Non-Proportional Responsive & Component Scaling

Do not tie typography or padding to rigid linear ratios across sizes:

- **Large elements shrink faster than small elements on mobile.** Desktop `45px` headline over `18px` body (`2.5x`) breaks on mobile if scaled proportionally (`35px` over `14px`). Compress the desktop-to-mobile headline ratio toward `1.5x–1.7x` (`20–24px` over `14px`).
- **Disproportionate button padding** makes size variants feel purposeful rather than zoomed (verbatim book proportions):

| Button Variant | `font-size` | `padding` (Y / X) | Visual Feel                    |
| :------------- | :---------: | :---------------: | :----------------------------- |
| Extra Small    |   `12px`    |     `6px 8px`     | Tight, compact utility control |
| Small          |   `14px`    |    `8px 10px`     | Dense toolbar / table action   |
| Default        |   `16px`    |    `12px 16px`    | Balanced standard action       |
| Large          |   `20px`    |    `15px 30px`    | Generous hero CTA              |

## 6. Unambiguous Spacing (Proximity Law)

Whenever whitespace—rather than borders or background fills—groups elements, **outer spacing around a group must strictly exceed inner spacing within the group**:

- **Stacked form fields:** `margin-bottom: 8–10px` under `<label>`, `margin-bottom: 20–24px` under each field group (never equal `20px / 20px`).
- **Article headings:** `margin-top: 32–36px` above section headings, `margin-bottom: 12px` below (never equal `24px / 24px`).
- **Multi-line bullet lists:** Gap between list items (e.g., `32–36px` or `1.5x` line-height) must exceed line spacing within a single wrapped item (`24px`).
- **Horizontal metadata clusters (icon + count):** `4–6px` between an icon and its count, `24–36px` between adjacent metric pairs (never equal `16px / 16px`).
