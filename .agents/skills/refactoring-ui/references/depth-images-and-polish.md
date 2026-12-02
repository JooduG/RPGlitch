# Depth, Images, and Finishing Touches Reference

Distilled operational rules from **Refactoring UI** Chapters 6–8 and **Leveling Up** (Creating Depth; Working with Images; Finishing Touches).

## 1. Creating Depth (Overhead Light & Two-Part Elevation)

### Fundamental Light Rule: Light Comes From Above

Viewers look slightly downward at screens, so overhead light strikes upward-facing horizontal bevels and casts shadows downward:

- **Raised elements (buttons, cards):** Make the visible top edge slightly lighter using a **hand-picked lighter same-hue top border or `1px` inset top shadow** (never semi-transparent white, which desaturates the hue), and add a sharp dark shadow beneath (`1–2px` vertical offset, tight blur).
- **Inset elements (wells, text inputs, checkboxes):** Add a subtle dark `inset` box shadow with a small positive Y-offset at the top (`inset 0 2px 4px hsla(211,44%,14%,0.08)`), plus a slightly lighter bottom edge (`1px` lighter bottom border or negative-Y inset highlight). Borrow cues lightly—never aim for heavy photorealism.

### 5-Level Elevation System (Two-Part Shadows with Ambient Fade)

Combine two layered shadows per elevation stop: (1) a **direct-light shadow** (larger Y-offset and softer blur) and (2) an **ambient-occlusion shadow** (tighter, darker, small offset directly under the edge). **Critical physics rule:** as elevation increases, fade out the tight ambient shadow until it vanishes at level 5 (objects high off a surface cast no sharp contact shadow). **(Concrete token values synthesized to operationalize Refactoring UI's ambient-fade physics, informed by Tailwind CSS elevation progressions; stored in `assets/tokens.css`.)**

| Level | Token        | Typical z-Axis Component        | Direct Shadow                 | Tight Ambient Shadow (Fading)   |
| :---: | :----------- | :------------------------------ | :---------------------------- | :------------------------------ |
|   1   | `--shadow-1` | Subtle cards, buttons           | `0 1px 3px hsla(..., 0.12)`   | `0 1px 2px hsla(..., 0.24)`     |
|   2   | `--shadow-2` | Hover cards, sticky headers     | `0 3px 6px hsla(..., 0.15)`   | `0 2px 4px hsla(..., 0.12)`     |
|   3   | `--shadow-3` | Dropdowns, popovers, tooltips   | `0 10px 20px hsla(..., 0.15)` | `0 3px 6px hsla(..., 0.10)`     |
|   4   | `--shadow-4` | Floating drawers, dragged items | `0 15px 25px hsla(..., 0.15)` | `0 5px 10px hsla(..., 0.05)`    |
|   5   | `--shadow-5` | Modal dialogs                   | `0 20px 40px hsla(..., 0.20)` | **(Ambient shadow eliminated)** |

- **Interactive elevation cues:** Increase elevation on drag/hover to signal lift; shrink or remove shadow on `:active` press so buttons feel depressed into the surface.
- **Depth in flat designs:** Use tonal lightness (**lighter = closer/raised, darker = farther/inset**) or crisp zero-blur solid vertical shadows (`0 2px 0 hsla(211, 44%, 14%, 0.14)`).
- **Layering via overlap:** Let cards straddle transitions between two background colors, extend taller than a parent band, or float carousel controls across edges. On overlapping images/avatars, add a `2–3px` **"invisible border"** matching the parent background color so overlapping edges never clash.

## 2. Working with Images and Icons

1. **Photography quality:** Use professional photography or curated high-res stock (e.g., Unsplash). Never ship placeholder frames planning to swap in casual smartphone photos later.
2. **Consistent text contrast over photos (4 techniques):** Dynamic photos mix bright highlights and deep shadows that break plain text. Flatten image dynamics using one of:
   - **Semi-transparent overlay:** Dark scrim (`rgba(0,0,0,0.45–0.65)`) under white text; light scrim (`rgba(255,255,255,0.65–0.85)`) under dark text.
   - **Lower image contrast** and compensate brightness slightly to preserve tonal balance without heavy dimming.
   - **Single-color brand tint (3 steps):** Lower image contrast -> desaturate completely -> apply solid brand fill with `mix-blend-mode: multiply`.
   - **Subtle `text-shadow` glow:** Zero X/Y offset (`0 0 12px rgba(0,0,0,0.6)`), paired with mild contrast reduction to localize legibility behind letterforms.
3. **Respect every asset's intended scale:**
   - **Never scale `16–24px` icons up 3–4x:** Blown-up vector icons look chunky and crude. Keep the icon near native size (`20–24px`) centered inside a larger tinted circular or rounded-square badge (`48–64px`).
   - **Never shrink full-desktop screenshots 70%:** `16px` UI text collapses into `4px` noise. Capture at tablet width with generous display real estate, show a focused partial crop, or draw a simplified wireframe illustration replacing tiny copy with clean bars.
   - **Never shrink complex `128px` logos to `16px` favicons:** Redraw a deliberately simplified mark at `16px`.
4. **Harden user-uploaded content:**
   - Lock uniform container dimensions and crop safely with `object-fit: cover; object-position: center;` (or `background-size: cover`).
   - Prevent background bleed (e.g., white-background user photo on a white card) using a **subtle inset shadow** (`box-shadow: inset 0 0 0 1px hsla(211, 44%, 14%, 0.10)`) rather than an opaque outer border that clashes with image hues.

## 3. Finishing Touches & Visual Polish

- **Supercharge existing defaults:** Replace plain list dots with contextual icons (checkmarks, arrows, padlocks for security lists); promote testimonial quotation marks into large low-contrast graphic accents; style intentional link underlines; tint custom checkboxes and radio buttons (`accent-color` or custom SVG) with the brand primary color.
- **Add personality with `3–4px` accent borders:** Apply across the top of a card, alongside active nav items, on the left edge of alert banners, as a short accent bar beneath a headline, or spanning the top viewport edge.
- **Subtle background decoration:** Alternate light neutral panel backgrounds to separate page bands; use gentle gradients strictly **≤30° apart in hue**; layer low-contrast repeating SVG patterns (full or single-edge) or minimalist geometric/map graphics that never compete with foreground copy.
- **Prioritize empty states:** Treat empty states as first-run onboarding—lead with a focused graphic/illustration and an unmistakable primary CTA, and **hide inert tabs, search inputs, and filter bars** until the user actually has items to filter.
- **Eliminate border clutter (3 replacements):** Before drawing another `1px` border, reach for: (1) a subtle box shadow (`--shadow-1` on a contrasting canvas), (2) two slightly distinct background colors (delete the border whenever adjacent backgrounds already differ), or (3) generous whitespace.
- **Think outside default component templates:** Turn dropdown menus into structured multi-column panels with icons and descriptions; merge non-sortable table columns into multi-line hierarchical cells with avatars and status badges; upgrade critical radio button groups into rich selectable cards.
- **Self-critique loop (Leveling Up):** Before concluding, inspect your implementation for unintuitive opportunities—such as inverting a datepicker surface, nesting an action button cleanly inside a text input, or removing one redundant accessory border or eyebrow label.
