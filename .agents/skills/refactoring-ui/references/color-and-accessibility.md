# Color Systems and Accessibility Reference

Distilled operational rules from **Refactoring UI** Chapter 5 (Working with Color), paired with verified HSP perceived-brightness and WCAG 2.1 relative-luminance mechanics.

## 1. Work in HSL (Never Hex, RGB, or HSB for Palette Design)

Hex and RGB obscure visual relationships in code; HSB (`Brightness`) does not match browser CSS and behaves differently (`100%` brightness is only white at `0%` saturation). Always author color systems in **HSL**:

- **Hue (`0°–360°`):** Color-wheel position (`0°` red, `120°` green, `240°` blue). Irrelevant when `S=0%`.
- **Saturation (`0%–100%`):** Chroma intensity (`0%` neutral grey, `100%` fully vivid).
- **Lightness (`0%–100%`):** `0%` pure black, `50%` pure hue, `100%` pure white.

## 2. Real UIs Need 3 Palette Categories (40–80 Swatches, Not 5 Hex Codes)

1. **Greys (8–10 shades):** Drives text, backgrounds, borders, inputs, and panels. Never start at pure `#000000` (looks unnatural); begin with a rich near-black `900` (`L≈14%`) and step up to subtle off-white `100` (`L≈96%`).
2. **Primary color(s) (1–2 hues, 5–10 shades each):** Anchors brand identity, primary buttons, and active nav indicators. Ultra-light `100` tints backgrounds; dark `800–900` renders high-contrast colored text.
3. **Semantic & categorical accents (5–10 shades each):** Red (`danger` / destructive confirmation), yellow-amber (`warning`), green (`success` / positive trends), plus additional hues for new-feature callouts, chart series, tags, or calendar categories.

## 3. Up-Front 9-Shade Scale Construction (`100`–`900`)

Never generate shades ad-hoc with CSS preprocessor `lighten()`/`darken()` functions (which spawn dozens of near-duplicate colors). Define 9 fixed stops up front:

1. Pick **`500` (base)** by eye as a strong button or mid-tone anchor (do not force `L=50%`).
2. Pick the edges in real context (e.g., an alert banner): **`900` (darkest)** for readable text and **`100` (lightest)** for tinted surface fill.
3. Interpolate midpoints **`700`** and **`300`** as balanced compromises between `500` and each edge.
4. Fill remaining gaps **`800`**, **`600`**, **`400`**, and **`200`**.
5. Refine by eye during actual UI work, and resist adding one-off intermediate shades. _(For greys, start directly from `900` darkest text and `100` off-white surface, then bisect inward.)_

## 4. Combating Saturation Decay & Rotating Hue via Perceived Brightness

### Saturation Decay Compensation

In HSL, identical saturation looks progressively more washed out as lightness moves away from `50%` toward `0%` or `100%`. **Increase saturation toward both the `100–200` and `800–900` ends** so light tints and dark shades retain color richness.

### Hue Rotation via Perceived Brightness (HSP)

Hues at identical `S=100%, L=50%` possess drastically different human perceived brightness (`HSP = sqrt(0.299*R^2 + 0.587*G^2 + 0.114*B^2)`):

| Hue            | Classification          | HSP Brightness | WCAG Luminance | Rotation Rule                               |
| :------------- | :---------------------- | :------------: | :------------: | :------------------------------------------ |
| `0°` Red       | Dark Trough (local min) |    `54.7%`     |    `0.2126`    | Rotate toward `0°` to darken warm hues      |
| `60°` Yellow   | Bright Peak (local max) |    `94.1%`     |    `0.9278`    | Rotate toward `60°` to lighten red/green    |
| `120°` Green   | Dark Trough (local min) |    `76.6%`     |    `0.7152`    | Rotate toward `120°` to darken yellow/cyan  |
| `180°` Cyan    | Bright Peak (local max) |    `83.7%`     |    `0.7874`    | Rotate toward `180°` to lighten green/blue  |
| `240°` Blue    | Dark Trough (local min) |    `33.8%`     |    `0.0722`    | Rotate toward `240°` to darken cyan/magenta |
| `300°` Magenta | Bright Peak (local max) |    `64.3%`     |    `0.2848`    | Rotate toward `300°` to lighten blue/red    |

- **To lighten vividly:** Rotate hue toward the nearest bright peak (`60°`, `180°`, or `300°`) while increasing lightness.
- **To darken richly:** Rotate hue toward the nearest dark trough (`0°`, `120°`, or `240°`) while decreasing lightness. Classic case: shifting yellow (`50°`) gradually toward warm orange (`26°`) as it darkens produces rich amber instead of muddy brown.
- **Hard cap:** Never rotate hue more than **`20°–30°`** total from the base or the stop reads as a different color family.

### Tinted Cool and Warm Greys

Pure `S=0%` grey often feels sterile. Saturate greys lightly with blue (`~209°–212°`) for a cool crisp feel, or yellow/orange (`~30°–40°`) for a warm editorial feel—remembering to boost saturation at the `100` and `900` ends to preserve uniform temperature.

## 5. WCAG 2.1 Accessibility Without Ugly Hierarchy

Minimum WCAG 2.1 AA ratios (never round `4.499:1` up to pass; note that **Refactoring UI** p. 162 informally approximates normal text as `<18px`, whereas formal WCAG 2.1 thresholds use CSS points):

- **Normal text (`<18pt` / `<24px`, or `<14pt` / `<18.66px` bold):** `≥4.5:1` (AAA: `≥7.0:1`).
- **Large text (`≥18pt` / `≥24px`, or `≥14pt` / `≥18.66px` bold) & UI components/borders/icons (SC 1.4.11):** `≥3.0:1`.

Three tactical fixes when color fights hierarchy or accessibility:

1. **Flip the contrast:** White text on a colored badge or alert often requires such a dark background to hit `4.5:1` that the element hijacks page attention. Flip it to **dark `900` colored text on a light `100` tinted background**—preserves semantic color, exceeds `10:1` contrast, and sits calmly in the hierarchy.
2. **Rotate hue on dark colored panels:** When secondary colored text on a dark panel cannot reach `4.5:1` without turning nearly white, rotate its hue up to `25°–30°` toward the nearest bright peak (`60°`, `180°`, `300°`) to boost luminance while keeping color identity.
3. **Never rely on color alone:** Pair red/green metric deltas with directional arrows (`↑`/`↓`) or explicit signs/icons. On multi-line charts, vary lightness contrast (dark vs. mid vs. light shades) and line styles/markers so colorblind users can distinguish every series effortlessly.

Run `python3 scripts/audit_ui_tokens.py contrast --fg ... --bg ...` on every custom text/surface pair and `generate-palette --base ...` when bootstrapping a brand color.
