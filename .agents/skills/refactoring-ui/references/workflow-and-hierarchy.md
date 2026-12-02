# Workflow and Visual Hierarchy Reference

Distilled operational rules from **Refactoring UI** Chapters 1–2 (Starting from Scratch; Hierarchy is Everything).

## 1. Feature-First, Low-Fidelity, Iterative Workflow

1. **Start with a feature, not the application shell.** Never begin by debating top-nav vs. sidebar, logo placement, or full-width vs. boxed containers. Design one concrete functional feature first (e.g., for a flight service: departure city, destination city, depart/return dates, search button). Navigation emerges after several features exist.
2. **Hold detail and color until hierarchy works in grayscale.** Sketch or prototype in grayscale first so spacing, size, weight, and tonal contrast carry the entire hierarchy. Treat wireframes as disposable; move to real code quickly so real interactions expose edge cases instead of guessing in static mockups.
3. **Work in short design-build cycles and be a pessimist.** Do not design every screen or edge case up front. Strip unbuilt "nice-to-have" functionality (such as file attachments in an initial comment form) so you always ship the smallest complete version first.

## 2. Concrete Personality Levers

Translate abstract brand traits into four explicit decisions (never leave them accidental):

| Lever | Formal / Serious | Neutral / Clean | Playful / Friendly |
| :-- | :-- | :-- | :-- |
| **Typography** | Classic serif (`Freight Text`, Georgia-class) or sharp geometric sans | Neutral sans-serif (`Inter`, `Helvetica`, system stack) | Rounded sans-serif (`Proxima Soft`, `Nunito`) |
| **Color** | Deep navy, slate, muted gold (luxury/sophistication) | Safe, familiar blue | Vibrant pink, coral, warm bright accents |
| **Border Radius** | `0px` (sharp corners) | `2px–6px` (subtle rounding) | `8px–16px` (generous rounding) |
| **Microcopy Tone** | Impersonal, official (**"Thank you Mr. Benson. Please provide a phone number..."**) | Plain, direct, active voice | Casual, warm (**"Sweet, thanks Steve! Where can we send your code?"**) |

**Consistency lock:** Never mix sharp `0px` corners with large `8–16px` rounded corners in the same interface (exempting circular avatars or pill badges). Borrow inspiration from adjacent domains your audience trusts, not direct competitors.

## 3. Constrained Systems & Process of Elimination

Define discrete option pools up front across 12 domains: font size, font weight, line height, color, margin, padding, width, height, box shadows, border radius, border width, and opacity.

When choosing any value (e.g., icon size from `12px, 16px, 24px, 32px`):

1. Pick an initial guess (e.g., `16px`).
2. Compare against its immediate neighbors (`12px` and `24px`).
3. If both neighbors look noticeably worse, lock the middle value. If an outer neighbor looks better, recenter on it and compare once more.

## 4. Visual Hierarchy Mechanics

Visual hierarchy—making primary content unmistakable while deliberately subordinating secondary and tertiary elements—creates the feeling of a "designed" interface even without changing layout, font, or color scheme.

### Combine Size, Weight, and Color (Not Size Alone)

Relying solely on `font-size` produces oversized primary titles and illegible tiny footnotes. Balance three levers:

- **Font weight (2 weights max in UI):** Regular (`400` or `500`) for most copy; Heavy (`600` or `700`) for emphasized primary elements. **Never use `<400` (`100–300`)** for UI copy—thin weights break down at small sizes; de-emphasize with softer color or smaller size instead.
- **Text color (2–3 tiers on light backgrounds):**
  - Primary: very dark tinted grey (e.g., `var(--color-grey-900)` / book example `hsl(202, 57%, 15%)`).
  - Secondary: medium-dark grey (e.g., `var(--color-grey-700)` / book example `hsl(201, 23%, 34%)`).
  - Tertiary: softer grey still clearing WCAG 4.5:1 for readable copy (use `var(--color-grey-600)` `5.71:1` on white; note that the book's illustrative `hsl(203, 15%, 47%)` scores `4.36:1` on white, just below AA normal).

### Text on Colored Backgrounds

- **Never put neutral grey text on a colored background**—grey only works on white because it reduces contrast; on color it looks muddy and clashing.
- **Avoid semi-transparent white (`rgba(255,255,255,0.6)` / `hsla(0,0%,100%,0.6)`)**—it washes out, looks disabled, and leaks background textures/images through letterforms.
- **Correct technique:** Hand-pick a solid color sharing the background's hue with adjusted saturation and lightness (book example: `hsl(183, 70%, 84%)` on dark teal `hsl(183, 76%, 24%)`, `5.30:1`).

### Emphasize by De-Emphasizing

When an active item or main panel fails to stand out even after adding emphasis, **strip emphasis from competing siblings**:

- Soften inactive nav links instead of making the active link louder.
- Remove solid background color from a competing sidebar so it sits quietly on the page canvas, elevating the main workspace card automatically.

### Labels Are a Last Resort (Data Display, Not Form Inputs)

Avoid naive `Label: Value` stacks that flatten every field to equal weight:

1. **Omit the label** whenever data format (`janedoe@example.com`, `(555) 765-4321`, `$19.99`) or contextual placement (`Customer Support` directly beneath an employee's name) is self-explanatory.
2. **Combine label and value into one phrase** when a bare number is ambiguous (`12 left in stock` instead of `In stock: 12`; `3 Bedrooms` instead of `Bedrooms: 3`).
3. **Subordinate necessary labels** on dashboards or KPI cards (smaller size, softer color, lighter weight—data dominates, label supports).
4. **Invert only on spec-sheet lookups** where users scan for keys (e.g., searching a phone spec sheet for `Depth` rather than `7.6 mm`): make the label slightly darker and the value slightly softer without starving value contrast.

### Separate Visual Hierarchy from Document Hierarchy

Choose HTML elements (`<h1>`–`<h6>`) strictly for semantic outline and accessibility, then reset and style them purely for visual hierarchy. In app UIs, page/section headings (e.g., `Manage Account`, `Profile`) often act as quiet labels (`14–16px`) or visually hidden `sr-only` landmarks rather than oversized `24–36px` banners.

### Balance Surface Area (Weight vs. Contrast)

Elements covering more pixel surface area feel heavier even at identical color:

- **Heavy solid icons beside text:** De-emphasize the icon by lowering its contrast (book example: icon `hsl(212, 20%, 68%)` beside text `hsl(212, 20%, 13%)`).
- **Faint `1px` dividers:** Darkening a `1px` border creates harsh visual noise; instead keep the soft color and increase border width to `2px` (book example: `border: 2px solid hsl(210, 23%, 95%)`).

### Action Hierarchy Over Pure Semantics

Every view sits on an action pyramid; style by hierarchy first, semantic color second:

- **Primary (at most 1 per view):** High-contrast solid fill (`var(--color-primary-600)` + white text).
- **Secondary (1–2 per view):** Clear outline or subtle tinted background, never competing with primary.
- **Tertiary (rare/ancillary):** Plain text link treatment; discoverable yet quiet.
- **Destructive actions:** Never make a non-primary delete/unpublish button bright solid red on the main page. Style it secondary or tertiary (optionally tinted red on hover), then apply the solid danger-red primary fill inside the **confirmation modal** where deletion is the actual primary action.
