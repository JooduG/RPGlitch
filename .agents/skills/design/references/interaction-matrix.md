# Interaction & Safety Reference Matrix

> Read when building or auditing interactive controls, cards, rows, modals/popovers, keyboard shortcuts, or mobile touch/keyboard behavior. Kinetic timings live in [motion/SKILL.md](../../motion/SKILL.md).

---

## 1. Element-to-Expectation Matrix

| Element | Primary Click / Tap | Right-Click / Context Menu | Hover (`pointer: fine`) | Drag / Abort | Keyboard & Touch Parity |
| :-- | :-- | :-- | :-- | :-- | :-- |
| **Button (`<button type="button">`)** | In-place action on **up-event** (`click`/`pointerup`); width-locked loading state if async. | Native browser menu (do not hijack). | `cursor: pointer`; `not-allowed` if disabled. | None; press-down + slide-off aborts click (WCAG 2.5.2). | Enter (`keydown`) & Space (`keyup`, cancellable). Touch: `>= 44–48px` target, `touch-action: manipulation`. |
| **Link (`<a href>`)** | Navigates same tab; Cmd/Ctrl+click or middle-click opens new tab. | Native link menu (do not hijack). | `cursor: pointer` + underline/highlight (no bold weight shift) + URL preview. | Preserve native URL drag. | Enter only (Space scrolls). Standalone/nav links get generous padding (inline prose links exempt from `24px` floor). |
| **Card (`<li>` + heading stop)** | Single unified hit-area; nested actions act independently (`EntityCard` heading stop when `MacroText` buttons exist). | Native menu on links; custom menu only with visible `⋯` + `Shift+F10`. | Synchronized border/elevation; mirror on `:focus-visible` / `:has(:focus-visible)` (not raw `:focus-within`). | Preserve text selection (`< 200ms` click proxy) or dedicated drag handle (`grab`/`grabbing`, `~4px` threshold). | Never nest interactives inside a card `<button>`. Touch: visible secondary triggers / `⋯`. |
| **List Item / Row** | Opens detail or selects row; checkbox selects (`Shift+click` range; `Esc` clears). | Custom cursor-anchored menu only on dense workspace objects + visible `⋯` + `Shift+F10`. | Row highlight; optional `<= 3` icons + `⋯` in pre-reserved space (zero reflow). | Dedicated grip handle (`user-select: none` on handle only); `Esc` cancels. | Roving tabindex / arrows; `Shift+F10` opens menu; touch: always-visible `⋯` + single-tap up/down reorder (WCAG 2.5.7). |
| **Image / Media** | Thumbnails enlarge in lightbox; video toggles play/pause. | Native media menu (never block). | `cursor: zoom-in` on expandable images; video reveals transport controls. | Pan zoomed media (`grab`/`grabbing`); scrub timeline. | Space play/pause, arrows step/scrub, `Esc` closes lightbox. Visible zoom/seek controls (WCAG 2.5.1, 2.5.7). |
| **Toggle Switch (`role="switch"`)** | Flips binary state with **immediate effect** (no Save button). | Native browser menu. | `cursor: pointer`; track/thumb emphasis. | Click/tap primary. | Space (and Enter on ARIA button); `aria-checked`; `user-select: none` on `<label>`; `>= 44px` tappable wrapper. |
| **Input / Select / Slider** | `<label for>` focuses input; tap on slider track jumps value. | **Strictly native** browser menu (paste, spellcheck, autofill). | `text` (inputs), `pointer` (select/check/radio), `grab` (slider), `default` (readonly), `not-allowed` (disabled). | Text selection in inputs; slider drag (`grabbing`). | Natural Tab order; `< 5` options -> segmented/radio/toggle, `5–12` -> Select, `> 12` -> searchable `Dropdown`. `>= 16px` font; numeric input beside slider (WCAG 2.5.7). |
| **Modal (`<dialog>`) / Popover (`popover`)** | Modal traps focus + marks background inert. Backdrop closes **informational** modals only. Popover (`auto`) light-dismisses. | Native menu inside overlay. | Hovercards obey WCAG 1.4.13 (hoverable, persistent, `Esc`-dismissible). | Disable backdrop dismiss on dirty forms/confirms; require `pointerdown` + `pointerup` outside panel on info modals. | Modal traps Tab, closes on `Esc`, restores focus to trigger; confirm dialogs focus Cancel/Keep first. Never use `history.pushState()` inside Perchance iframe. |

---

## 2. RPGlitch Zone Decision Matrix

| Zone | RPGlitch Surfaces | Governing Rules | Conflict Tiebreaker (`if/then`) |
| :-- | :-- | :-- | :-- |
| **Stage (IC)** | `Storymode.svelte` | Reading calm, `50–75` real chars (`~58–65ch`), `line-height: 1.5–1.6`, `>= 4.5:1` contrast plates, selectable prose. | **If** atmosphere/mood conflicts with readability -> **Readability wins**; zero continuous motion under prose. |
| **Boundary** | `Console.svelte` | Sub-`100ms` visual press acknowledgment, reachable `Stop` wired to abort, `visualViewport` keyboard lift, `>= 44px` coarse controls. | **If** minimalism conflicts with abort/mode visibility -> **Error prevention & abort control win.** |
| **Control Room (OOC)** | `Profile.svelte`, `DevWing.svelte`, `StoryLibrary.svelte` | Deterministic web UX, searchable `Dropdown` (`> 12` items), explicit Undo/confirm blast-radius tiers, `Shift+F10` + `⋯`. | **If** drama/flair conflicts with editing speed or context safety -> **Speed & safety win.** |
| **Global Platform & A11y** | `App.svelte`, `DESIGN.md`, `@atoms`, `@molecules` | WCAG 2.2 AA, `:focus-visible` (`>= 2px`, `>= 3:1`, `scroll-margin`), `role="log"` + silent `aria-busy` + `role="status"`, `prefers-reduced-motion`, no `history.pushState()`. | **If** any feature assumes hover, swipe, sound, mouse, or full vision -> **Parity & Access wins (Tier 1 veto).** |

---

## 3. Keyboard, Shortcut & Pointer Parity Matrix

| Rule / Standard | Concrete Contract |
| :-- | :-- |
| **Composite Widgets (APG)** | One tab stop per widget (`Tab`/`Shift+Tab`); never `tabindex > 0`. Internal arrows + `Home`/`End` via **roving tabindex** (`tabindex="0"` active child, `-1` siblings) or `aria-activedescendant` (comboboxes/virtual grids). |
| **Context Menu Parity** | Every custom `contextmenu` trigger must open on `Shift+F10` (plus Context Menu key) anchored to the element and provide a visible `⋯` button. |
| **WCAG 2.1.4 (Char Key Shortcuts)** | Single-character shortcuts (e.g., `E`, `R`, `/`) must be turn-offable, remappable with a modifier, or active **only** while their component has keyboard focus. |
| **OS, IME & AltGr Guards** | Never hijack browser chords (`Ctrl/Cmd + C,V,X,T,W,N,L,F,R,+/−,1–9`). Guard custom handlers with `!event.isComposing` (IME) and `!event.altKey` when checking `ctrlKey` (European AltGr sends `ctrlKey && altKey`). |
| **WCAG 2.5.1 / 2.5.7 (Gestures & Drag)** | Every multipoint gesture, swipe, timed hold, or drag needs a **single-pointer click/tap alternative** (keyboard parity alone does not satisfy SC 2.5.7). |
| **WCAG 2.5.2 (Pointer Cancellation)** | Trigger actions on `click` / `pointerup`; use `pointerdown` strictly for visual pressed-state feedback. |
| **WCAG 1.4.13 (Hover/Focus Content)** | Revealed tooltips/popovers must be **Dismissible** (`Esc` without moving pointer/focus), **Hoverable** (pointer can enter), and **Persistent** until dismissed/exited. |
| **CSS `cursor` Semantics** | `pointer`: enabled clickable controls/links/selects/checkboxes/radios. `default`: inert chrome/readonly. `text`: inputs/prose. `grab`/`grabbing`: sliders/drag handles. `zoom-in`/`zoom-out`: expandable media. `progress`: async background work (UI interactive). `wait`: blocked UI. `not-allowed`: disabled controls / invalid drop zones. |

---

## 4. Feedback, Control States & Blast-Radius Safety Matrix

### Toast-Replacement Feedback Patterns

| Action Type | Required Feedback Pattern |
| :-- | :-- |
| **Simple direct action** (copy, toggle, star) | Direct visible UI state change (e.g., button label -> `"Copied"` + polite live-region note). No toast. |
| **Complex / bulk result** | Persistent inline contextual banner near the affected region until dismissed. |
| **Field or critical error** | Inline field validation or modal dialog. Never hide actionable errors in timed toasts. |
| **Routine reversible Undo** (OOC) | Inline Undo or **non-auto-dismissing, user-dismissible** Undo toast (never 3–5s auto-dismiss holding the only Undo — WCAG 2.2.1). |

### Blast-Radius Safety Tiers

| Tier | Examples | Pattern | Guard |
| :-- | :-- | :-- | :-- |
| **Tier 1 · Routine & reversible** | Remove OOC item, archive, clear filter | Execute immediately + inline Undo or user-dismissible non-timed Undo toast | Zero upfront modal; never force inline Undo banners onto the Stage |
| **Tier 2 · Single-resource irreversible** | Delete story, delete character, discard dirty form | `role="alertdialog"`, solid danger-red confirm button | Exact name/count, verb-noun buttons (`Delete story` / `Keep story`), **initial focus on Cancel/Keep** |
| **Tier 3 · Wide blast radius** | Wipe library / destructive bulk reset | Isolated Danger Zone, two-step warning, type-to-confirm | Never default-focused, never optimistic UI |

### Six Required Interactive Control States

1. **Enabled**: Rest state with clear signifier (shape, border, fill, or underline — never indistinguishable from static labels).
2. **Hovered**: Elevated contrast/fill gated inside `@media (hover: hover)` (no theme hover transforms).
3. **Focused**: `:focus-visible` outline (`>= 2px`, `2px` offset, `>= 3:1` contrast, `scroll-margin` clears sticky bars).
4. **Pressed / Active**: Visual response within `<= 150ms` on `pointerdown` / `:active` (`active:scale-sink`).
5. **Loading / Busy**: Width-locked button (prevents layout jump), repeat clicks blocked, RPGlitch busy styling (`brightness-90` / `brightness-75`, `grayscale*`, `cursor-wait`, `pointer-events-none`, `finally`-released).
6. **Disabled / `aria-disabled`**: Prefer enabled submit + inline validation, or `aria-disabled="true"` + visible reason so focus is retained; reserve native `disabled` (`opacity-30 cursor-not-allowed`) for genuinely unavailable non-submit controls.
