# Design Skill Pitfalls

> Empirical scar tissue for RPGlitch design tokens, UI primitives, and layout rules. Read this file before editing `DESIGN.md` tokens or `src/ui/` components.

---

## Pitfall 1: Hand-Editing Generated Token Mirrors (Occurrences: 1)

- **Trigger**: Adding or modifying a CSS token, utility class, or signature color.
- **Wrong Behavior**: Editing `src/media/design.css` or `src/utils/tokens.js` directly, or referencing nonexistent `src/data/definitions/signature-colors.js`.
- **Correct Behavior**: Edit YAML frontmatter or fenced `css` blocks in [DESIGN.md](../../../DESIGN.md), then run `pnpm run design:sync` (or `pnpm run design:sync:test`) to regenerate both mirrors.

## Pitfall 2: Unregistered `.no-scrollbar` or Custom Semantic Classes (Occurrences: 1)

- **Trigger**: Hiding scrollbars or adding custom semantic class names inside `.svelte` templates.
- **Wrong Behavior**: Using `.no-scrollbar` or inventing ad-hoc CSS classes not registered in [DESIGN.md](../../../DESIGN.md) `@utility` or [eslint.config.js](../../../eslint.config.js) (`better-tailwindcss/no-unknown-classes`).
- **Correct Behavior**: Use [ScrollArea.svelte](../../../src/ui/atoms/ScrollArea.svelte) or `scrollbar-none [&::-webkit-scrollbar]:hidden`. Register any new custom utility as an `@utility` block in `DESIGN.md` (and whitelist non-Tailwind component classes in `eslint.config.js`).

## Pitfall 3: Unguarded View Transitions or Mixing Directives (Occurrences: 1)

- **Trigger**: Triggering view/layout morphs or styling an element that carries `view-transition-name`.
- **Wrong Behavior**: Calling `document.startViewTransition()` directly without concurrency guards, inventing unregistered `view-transition-name` values (e.g. `telemetry-card`), or combining Svelte `transition:` / `in:` / `out:` directives with `view-transition-name` on the same DOM node.
- **Correct Behavior**: Wrap DOM updates in `guarded_transition()` from [dom.js](../../../src/utils/dom.js), restrict view-transition names to those registered in `DESIGN.md` (`card-slot-ai`, `card-slot-user`, `card-slot-fractal`, `entity-morph-fractal`, `unified-console`, or dynamic card IDs), and delegate kinetic choreography to [motion/SKILL.md](../motion/SKILL.md).

## Pitfall 4: High-Luminance `--signature-color` Solid Fills With White Text (Occurrences: 1)

- **Trigger**: Rendering foreground text on a container tinted with an entity's dynamic `--signature-color`.
- **Wrong Behavior**: Setting a solid `var(--signature-color)` background with `text-white` (`--color-pure-white` / `--color-frisk`), which drops contrast to `1.22:1`–`1.78:1` on bright signatures (`#fde047`, `#fbbf24`, `#84cc16`).
- **Correct Behavior**: Use translucent `color-mix(in srgb, var(--signature-color) 10%, var(--color-glass-sunken))` wells over dark surfaces (as in `ChatBubble.svelte` and `Profile.svelte`) or gradient scrims (`from-black/95`), or switch foreground text to dark `--color-chalk` ink when painting a solid high-luminance fill.

## Pitfall 5: Bypassing `@atoms` / `@molecules` for Direct `bits-ui` Imports (Occurrences: 1)

- **Trigger**: Building buttons, dialogs, modals, dropdowns, sliders, toggles, meters, progress bars, scroll areas, or tooltips in organisms or views.
- **Wrong Behavior**: Importing raw primitives directly from `bits-ui` in organisms/views or referencing nonexistent wrappers (`Popover`, `DropdownMenu`, `NumberField`).
- **Correct Behavior**: Import wrappers from [src/ui/atoms/](../../../src/ui/atoms/index.js) (`@atoms`) and [src/ui/molecules/](../../../src/ui/molecules/index.js) (`@molecules`). Keep direct `bits-ui` (`^2.20.6`) imports (`AlertDialog`, `Avatar`, `Button`, `Collapsible`, `Dialog`, `Label`, `Meter`, `Progress`, `ScrollArea`, `Select`, `Slider`, `Switch`, `Tooltip`) encapsulated inside atoms and molecules.

## Pitfall 6: Box-in-a-Box Bracket Shells & Redundant `(i)` Tooltip Icons (Occurrences: 1)

- **Trigger**: Rendering parsed `[KEY: VALUE]` fields, tooltips, or field headers inside panels (`Profile.svelte`, `Tooltip.svelte`).
- **Wrong Behavior**: Bypassing `<TextField>` to build a separate pill-bordered header + individual `1px` bordered cards around each bracket entry, or adding standalone `(i)` info icons next to header labels.
- **Correct Behavior**: Render structured read-only content inside `<TextField>` via its `content` snippet (preserving the full `--signature-color` borderless header and `glass-input` hairline), separate rows cleanly with `divide-y divide-white/5`, attach `cursor-help` + `use:tooltip` directly to the header label (with `text-balance` in `Tooltip.svelte`), and reserve decorative borders strictly for purposeful top-level/focus/terminal containers per [DESIGN.md](../../../DESIGN.md).

## Pitfall 7: `Avatar` Placeholder Flicker & `z-10` Stacking Order (Occurrences: 1)

- **Trigger**: Rendering `<Avatar>` for an entity that already has `profile_picture`, or overlaying captions atop `<Avatar>`.
- **Wrong Behavior**: Mounting `Avatar.Fallback` unconditionally during `"loading"` (flashes initials before decode) or placing text overlays without a `z-index` (gets hidden behind `Avatar`'s `z-10` loaded image layer).
- **Correct Behavior**: Only render `Avatar.Fallback` in `Avatar.svelte` when `!has_media` or `loading_status === "error"`, and give text overlays `z-20`+ inside the card container.

## Pitfall 8: `InterfaceStore` (`app`) Entity Lists (Occurrences: 1)

- **Trigger**: Resolving `@ENTITY` bracket keys or looking up characters/fractals across `src/ui/` (`Profile.svelte`).
- **Wrong Behavior**: Reading nonexistent `app.characters` or `app.fractals` arrays (`undefined`), causing lookups to fail silently.
- **Correct Behavior**: Read `app.ai_list` and `app.fractal_list` (paired with active `session.active_*` records), or query `@data` `entities.list(...)`.

## Pitfall 9: Z-Index Escalation, Modal-Over-Modal Portals & `bits-ui` `wrapperProps` Stacking (Occurrences: 2)

- **Trigger**: Adding z-index layers to modals, secondary lightboxes (`ImagePreview.svelte`), backdrops, cards, or portalled floating UI (`Tooltip.Content`, `Select.Content`, `Modal`, `Backdrop`).
- **Wrong Behavior**: Leaving a secondary lightbox modal (`ImagePreview`) on the base `layer="modal"` (`--z-index-modal: 400`) or mounting `<ImagePreview />` before `<Profile />` in `App.svelte` (causing `Dialog.Portal` to paint behind an open Profile modal); passing hardcoded `z_index="1000"`/`"500"` overrides; using banned `z-elevated` / `z-backdrop` / `z-5` / `z-25` / bracketed `z-[...]` classes; putting `z-index` on `Tooltip.Content` / `Select.Content`'s inner `props` div instead of `wrapperProps`, or replacing `style:z-index` on `{...wrapperProps}` with a layered `class="z-tooltip"` (which loses to `wrapperProps`'s injected inline `style`); or using `z-popover` (`300`) for dropdowns opened inside modals (`z-modal: 400`).
- **Correct Behavior**: Use local `z-0`–`z-30` inside `isolate` wrappers for component internals, and the 7-tier global scale (`z-sticky`, `z-overlay`, `z-popover`, `z-modal`, `z-tooltip`, `z-toast`, `z-max`) for global chrome/portals. Pass `layer="image"` (`calc(var(--z-index-modal) + 10)` = `410`) to `<Modal>` / `<Backdrop>` for secondary image lightboxes and mount `<ImagePreview />` after `<Profile />` in `App.svelte` so lightboxes stack above `Profile` (`400`) while portalled tooltips and modal-hosted dropdowns (`style:z-index="var(--z-index-tooltip)"` = `500` on `bits-ui` `wrapperProps`—`style:<prop>` is required whenever spreading `{...wrapperProps}`) remain visible above both.

## Pitfall 10: Wing Signature Color Leakage (Occurrences: 1)

- **Trigger**: Styling `VisualWing`, `AudioWing`, or `DevWing` inside `Profile.svelte`'s `<aside data-wings-container>`.
- **Wrong Behavior**: Letting wings inherit `--signature-color` from the parent `Profile` modal or passing entity `signature_color` into `VisualWing` prompt fields.
- **Correct Behavior**: Pin `VisualWing` and `AudioWing` `<section>` roots to `style:--signature-color="var(--color-frozen)"` (fallback) and `DevWing` to `style:--signature-color="var(--color-electric-cyan)"`.

## Pitfall 11: VisualWing Prompt Refinement & Dirty-State Sync (Occurrences: 1)

- **Trigger**: Wiring image prompt enhancement or programmatic `char.modifiers.*` writes in `VisualWing.svelte`.
- **Wrong Behavior**: Calling removed `app.visual.envision()` or mutating `profile_state.char.modifiers.*` without calling `profile_state.mark_mutated()`.
- **Correct Behavior**: Import `refine_image_prompt` from `@engine` and call `profile_state.mark_mutated()` whenever programmatic actions update `modifiers.prompt`.

## Pitfall 12: `bits-ui` `ScrollArea.Scrollbar` Inline `position: absolute` Override (Occurrences: 1)

- **Trigger**: Positioning a `ScrollArea.Scrollbar` (`[data-orientation="vertical"]`) relative to the viewport (e.g., `position: fixed; right: 0;`) via `:global(...)` CSS or utility classes.
- **Wrong Behavior**: Writing `position: fixed;` without `!important`, which `bits-ui`'s `ScrollAreaScrollbarSharedState` (`mergeProps(restProps, scrollbarSharedState.props)`) silently overrides with an inline `style="position: absolute; ..."`, pinning the scrollbar to the centered grid column instead of the viewport edge.
- **Correct Behavior**: Use `position: fixed !important;` on the target `[data-orientation="vertical"]` rule (as in `src/ui/Storymode.svelte`).

## Pitfall 13: Container-Level `opacity-muted` / `grayscale` Dimming Foreground Text Overlays (Occurrences: 1)

- **Trigger**: Dimming or desaturating a card or media surface for secondary states (e.g., `incoming_only` on `EntityCard.svelte`).
- **Wrong Behavior**: Applying `opacity-muted grayscale` to the outer card root (`[data-card-root]`), which multiplies `0.6` opacity and grayscale across child headlines, signature borders, and glass callout text, making foreground text illegible against the backdrop.
- **Correct Behavior**: Scope `opacity-muted grayscale` strictly to the inner portrait/media wrapper (`<Avatar>` container) so the artwork dims while card borders, titles, and foreground callouts render at 100% contrast (`text-frisk`).

## Pitfall 14: Dynamic `role` Ternaries With Nonnegative `tabindex` (`a11y_no_noninteractive_tabindex`) (Occurrences: 1)

- **Trigger**: Toggling interactivity on a non-native interactive container (`<div role="button">`) such as `EntityCard.svelte` in `preview` mode.
- **Wrong Behavior**: Binding `role={preview ? undefined : "button"}` alongside `tabindex={disabled || preview ? -1 : 0}`. Svelte's static compiler does not correlate ternary branches across attributes and flags `a11y_no_noninteractive_tabindex` because a `<div>` whose `role` may be `undefined` cannot have a possible `0` `tabindex`.
- **Correct Behavior**: Keep `role="button"` static on the element and suppress assistive/keyboard focus in non-interactive modes via `tabindex={disabled || preview ? -1 : 0}` paired with `aria-hidden={preview ? "true" : undefined}` and `pointer-events-none`.

## Pitfall 15: `{@html}` in `Icon.svelte` (`audit:hygiene` Heresy) & SVG `currentColor` (Occurrences: 1)

- **Trigger**: Adding or consolidating inline `<svg>` icons into [Icon.svelte](../../../src/ui/atoms/Icon.svelte) or previewing SVGs standalone.
- **Wrong Behavior**: Rendering an `ICONS` HTML-string map with `{@html ICONS[name]}` (rejected by `pnpm run audit:hygiene` Phase A), or using `fill="currentColor"` on inner paths when `<svg>` sets `stroke="#..."` without setting `color` (inherits dark `#000` text).
- **Correct Behavior**: Express every icon in `Icon.svelte` `ICONS` as a single SVG `<path d="..." />` string and render declaratively via `<path d={ICONS[name]} fill={...} stroke={...} />` (forwarding `...rest` props onto `<svg>`). Always style `<svg>` via `color` + `stroke="currentColor"` when child elements use `currentColor`.

## Pitfall 16: Raw `safe_html` Telemetry Dropping `@ENTITY` Colors, Standalone `ContextMenu` Hierarchy, & Premature `warning_fill` (Occurrences: 1)

- **Trigger**: Rendering `[KEY: value]` telemetry rows (`ChatBubble.svelte`), standalone portalled `ContextMenu.svelte` headers/items, or `Console.svelte` generation action buttons.
- **Wrong Behavior**: Using `use:safe_html={render_telemetry_text(...)}` for bracket values (strips `@ENTITY` signature colors and `<MacroText />` hover/profile links); rendering `ContextMenu` headers as `text-xs uppercase` smaller than `text-xs font-semibold` items inside `max-w-60` (truncating `"Generate AI Character Image"`); or showing `warning_fill` ("Unstick Simulation") during normal non-streaming `execution.loading` turns.
- **Correct Behavior**: Render telemetry bracket values with `<MacroText text={item.value} entities={display_entities} />`, give `ContextMenu` headers natural-case `text-sm font-bold` above `text-xs font-medium` items with `max-w-72`, and route all active generations (`execution.stream.active || execution.loading`) to `Interrupt Generation`, reserving `warning_fill` strictly for `is_locked`.

## Pitfall 17: UI Organisms Importing from `@ui` Views (Occurrences: 1)

- **Trigger**: Relocating a component from `src/ui/` into `src/ui/organisms/` while retaining imports from `@ui` (or sibling stage views).
- **Wrong Behavior**: Importing view-level singletons or controllers (e.g. `import { storyboard } from "@ui"`) inside `@organisms`, violating `rank5-organisms-downward` in `graphit.architecture.json`.
- **Correct Behavior**: Pass view/controller actions and state down into the organism via props/callbacks from `App.svelte` (e.g. `<Console on_shuffle={() => storyboard.shuffle()} />`), preserving the strictly downward Rank 5 hierarchy.

## Pitfall 18: `*:pointer-events-auto` & `Modal` `className` Breaking Click-Outside and Off-Screen Modals (Occurrences: 1)

- **Trigger**: Wrapping full-viewport `pointer-events-none` containers inside `<Backdrop>` / `<Modal>` or passing panel layout classes (`relative`, `w-[...]`) to `<Modal class="...">`.
- **Wrong Behavior**: Using Tailwind `*:pointer-events-auto` on Backdrop/Modal wrappers (overrides base `pointer-events-none` on children, blocking click-outside); forwarding `class={className}` to `<Backdrop>` instead of `<Dialog.Content>` (caller `relative` overrides `Backdrop`'s `fixed inset-0`, pushing the modal off-screen below `100dvh`).
- **Correct Behavior**: Use `[&>*:not(.pointer-events-none)]:pointer-events-auto` on `<Backdrop>`/`<Modal>` wrappers, keep `<Backdrop>` strictly `fixed inset-0`, and pass `className` to `<Dialog.Content>`.

## Pitfall 19: Capture-Phase `window` `blur` & Missing `pointer-events-auto` on Portaled `ContextMenu` (Occurrences: 1)

- **Trigger**: Portaling floating menus (`ContextMenu.svelte`) to `document.body` or wiring `on_dismiss_outside` in `src/utils/dom.js`.
- **Wrong Behavior**: Omitting `pointer-events-auto` and explicit `style:z-index="var(--z-index-tooltip)"` on portaled menus (inherits `body`'s `pointer-events: none` while `bits-ui` modals are open); registering `window.addEventListener("blur", handler, true)` in capture phase (intercepts every child element's `blur` when focus moves to a clicked menu button and unmounts the menu before `click` fires).
- **Correct Behavior**: Give portaled menus `pointer-events-auto` + `style:z-index="var(--z-index-tooltip)"`, and register `window`'s `blur` listener with `capture: false` so it only fires when the browser window itself loses focus.

## Pitfall 20: Custom Audit `ignore-next-line` Approval & Inline `style="..."` Stylelint Disables (Occurrences: 1)

- **Trigger**: Suppressing custom audit rules (`audit:design:typography`, `audit:dead-code`, `audit:hygiene`) or Stylelint `property-disallowed-list` on inline `style="..."` attributes in `.svelte` files.
- **Wrong Behavior**: Adding `<!-- ignore-next-line -->` silently instead of fixing the underlying violation; placing `/* stylelint-disable-next-line ... */` outside `style="..."` (invalid HTML attribute position) or using `next-line` on the same line as the disallowed property.
- **Correct Behavior**: Fix violations directly and always ask user approval before using `<!-- ignore-next-line -->` / `// ignore-next-line`. For inline `style="..."` attributes, place `/* stylelint-disable-line <rule> */` **inside** the quotes on the same line as the property.

## Pitfall 21: `bits-ui` Slider Thumb Transform, `glass-input` Flex Centering & `Label` `w-full` Overflow (Occurrences: 1)

- **Trigger**: Positioning `<Slider.Thumb>` inside `Slider.svelte`, centering text inside a `@utility glass-input` `<button>`, or placing `<Label>` (`w-full`) inside an inline-flex control (`Toggle.svelte`).
- **Wrong Behavior**: Applying `top-1/2 -translate-y-1/2` on `<Slider.Thumb>` (collides with `bits-ui`'s inline `transform: translateX(-50%)` and shifts the thumb 8px below the track); relying on `text-center` alone on a `glass-input` button (its `display: flex` pins content top-left); or passing `w-auto flex-none` to `<Label>` inside `Toggle` (loses to `Label`'s `w-full` in Tailwind v4 and overflows adjacent grid columns, while `w-fit` on the wrapper shrinks the click target).
- **Correct Behavior**: Anchor `<Slider.Thumb>` with `top-0` inside its `h-4` (`size-4`) flex track wrapper; add `items-center justify-center` on `glass-input` buttons; and use `min-w-0` on `Toggle`'s outer wrapper with `w-auto! min-w-0 flex-1` on its `<Label>` so hover and click targets fill the cell cleanly without overflowing.

## Pitfall 22: OKLCH Neutral `h = 0` Hue Drift, Stale `--color-slate-*` Fallbacks, & CSS Keyword Leaks (Occurrences: 2)

- **Trigger**: Defining achromatic `oklch()` neutrals (`black`, `chalk`, `white`), migrating `color-mix()` glass surfaces, or resolving `entity.signature_color` in `src/utils/palette.js`.
- **Wrong Behavior**: Writing `oklch(0.205 0 0)` for neutrals (pulls `color-mix(in oklch, ...)` toward `0°` mauve/red), leaving `--color-slate-*` fallbacks under `--color-*: initial;` (makes `color-mix()` invalid at computed-value time and drops glass to `transparent`), adding case-insensitive/legacy alias shims in `palette.js`, or passing unmapped `signature_color` names straight to CSS (renders dark browser keywords like `green` `#008000`).
- **Correct Behavior**: Use `none` hue for achromatic neutrals (`oklch(0.205 0 none)`) or mix in Cartesian `oklab`, replace all `--color-slate-*` fallbacks with `--color-gunmetal`/`--color-frisk`, and keep `get_signature_color()` / `get_signature_label()` strictly exact-match on lowercase `PALETTE` tokens with deterministic 15-color hash fallback for unmapped values (never pass raw non-literal strings to CSS). Note: `npx designmd lint` (`audit:design:docs`) currently rejects `oklch(... none)`.

## Pitfall 23: `glass-input` / `::before` Border Utilities on Void `<input>` Elements (Occurrences: 1)

- **Trigger**: Styling an `<input>`, `<select>`, or other void/replaced element with `glass-input` or any `@utility` that draws borders via `::before` (`@apply mask-border-solid`).
- **Wrong Behavior**: Applying `class="glass-input"` directly on `<input>` — CSS `::before` pseudo-elements do not render on replaced elements, so the illuminated border and focus glow silently disappear.
- **Correct Behavior**: Wrap the `<input>` in a non-void container (`<div class="glass-input">` or `<span class="glass-input">`) and keep the inner `<input>` transparent/borderless (`bg-transparent outline-none`).

## Pitfall 24: Missing `color-scheme: dark` Causing Browser Auto Dark Mode to Invert Small Icons (Occurrences: 1)

- **Trigger**: Authoring or auditing `src/index.html` / `DESIGN.md` base styles, or diagnosing small (`24×24px` / `size-6`) dark-background thumbnails turning white/inverted in dropdowns while larger previews of the same URL look normal (even in Incognito).
- **Wrong Behavior**: Omitting `<meta name="color-scheme" content="dark" />` and `color-scheme: dark;` on `html, body` (allowing Chromium's Auto Dark Mode `DarkModeImageClassifier` to classify small low-color-count images as UI icons and invert them), or assuming Incognito rules out browser-level Force Dark flags.
- **Correct Behavior**: Keep `<meta name="color-scheme" content="dark" />` in [src/index.html](../../../src/index.html) and `color-scheme: dark;` on `html, body` in [DESIGN.md](../../../DESIGN.md) `@layer base` so browsers recognize RPGlitch as natively dark and skip auto-inversion heuristics.

## Pitfall 25: Unlayered Perchance `.flex`/`.grid` Bridge Beating Responsive Display Swaps (`flex ... md:grid`) (Occurrences: 1)

- **Trigger**: Applying responsive display utilities (e.g. `flex ... md:grid`) onto any of the 10 HTML5 landmark/section tags targeted by [DESIGN.md](../../../DESIGN.md)'s unlayered Perchance `normalize.css v3` bridge (`article`, `aside`, `details`, `figcaption`, `figure`, `footer`, `header`, `main`, `nav`, `section`).
- **Wrong Behavior**: Writing `class="flex flex-col ... md:grid"` on a `<section>` (or any of the 10 bridged tags) — the unlayered `:where(...).flex { display: flex; }` rule beats `@layer utilities`'s `md:grid`, locking the element to `display: flex` on desktop.
- **Correct Behavior**: Either use a `<div>` (immune to `normalize.css v3`) or keep the same display family across breakpoints (`grid grid-cols-1 md:grid-cols-[...]`) without mixing bare `flex` + `md:grid` on bridged tags.

## Pitfall 26: `@theme` Freezing `--color-signature` in Composite Tokens & Invalid `slate-*` CSS Fallbacks (Occurrences: 1)

- **Trigger**: Defining composite `@theme` tokens that reference `--color-signature` (like `--shadow-signature-glow`), or writing fallback colors inside `var(--color-signature, ...)` in Tailwind v4 utilities.
- **Wrong Behavior**: Putting `--shadow-signature-glow: 0 0 var(--spacing-standard) var(--color-signature)` in regular `@theme` (resolves `--color-signature` at `:root` to `--color-frozen` instead of each component's local `style:--color-signature`), or writing Tailwind token names like `border-(--color-signature,slate-600)/30` (`slate-600` is not a valid CSS color).
- **Correct Behavior**: Place composite tokens that depend on local `--color-signature` overrides in `@theme inline` in [DESIGN.md](../../../DESIGN.md), and use native `border-signature/N`, `bg-signature/N`, `text-signature` utilities (since `--color-signature` already defaults to `--color-frozen` on `:root`).

## Pitfall 27: Suggesting Icons Without Visual Previews (Occurrences: 1)

- **Trigger**: Proposing new or redesigned SVG icons.
- **Wrong Behavior**: Describing icon concepts in prose only without showing them.
- **Correct Behavior**: Always render candidate SVG paths visually in an HTML gallery artifact alongside existing icons so they can be inspected at multiple sizes and stroke weights.

## Pitfall 28: Using `style:` Directives on Svelte Components (Occurrences: 1)

- **Trigger**: Passing dynamic inline styles (such as `stroke-width`) to a Svelte component like `<Icon>`.
- **Wrong Behavior**: Using `style:stroke-width={value}` on a component, which fails compilation with `component_invalid_directive`.
- **Correct Behavior**: Pass a standard `style={`stroke-width: ${value}`}` prop forwarded via `...rest` to the root DOM element.

## Pitfall 29: CSS `blur-[...]` on Background Watermarks Behind `backdrop-blur` Cards (Occurrences: 1)

- **Trigger**: Placing a decorative SVG watermark behind glassmorphic `TextField` or card surfaces (`Profile.svelte`).
- **Wrong Behavior**: Adding `blur-[3px]` (`filter: blur()`) to the watermark, which promotes it to a separate GPU compositor layer and causes 1-frame/subpixel scroll desync.
- **Correct Behavior**: Omit `blur-[...]`, lower opacity (e.g., `text-signature/6`), and let the foreground card's `backdrop-blur` soften it naturally.

## Pitfall 30: Unscaled SVG Stroke Widths on Large Icons (Occurrences: 1)

- **Trigger**: Rendering `Icon.svelte` at large sizes (`size-16`–`size-36`) alongside headings on empty cards (`EntityCard.svelte`).
- **Wrong Behavior**: Relying on scaled `viewBox="0 0 24 24"` strokes (which blow up 4–6×) or mismatched arbitrary stroke weights.
- **Correct Behavior**: Keep `vector-effect="non-scaling-stroke"` in `Icon.svelte` and derive large empty-card icon/border pen weights from their paired heading size (`calc(2rem * 0.15)` for `h2`, `calc(var(--text-small) * 0.15)` for `h5`).

## Pitfall 31: Feed Virtualization (`content-visibility: auto`) & `innerText` Assertions (Occurrences: 1)

- **Trigger**: Reading or asserting Storymode feed messages in browser/E2E checks where off-screen rows use `content-visibility: auto`.
- **Wrong Behavior**: Reading `innerText` on the feed container, which silently omits off-screen virtualized messages.
- **Correct Behavior**: Always use `textContent` when asserting full feed content.

## Pitfall 32: Passing Fixed Size Utilities Directly to `<Avatar>` (Occurrences: 1)

- **Trigger**: Rendering `<Avatar>` as a small inline thumbnail (e.g., inside `Dropdown.svelte` items).
- **Wrong Behavior**: Passing `class="size-6 shrink-0 ..."` directly to `<Avatar>`, which gets overridden by `Avatar.svelte`'s built-in `h-full w-full` classes, expanding the avatar across the flex row and squashing sibling text.
- **Correct Behavior**: Wrap `<Avatar>` in a sized container (`<div class="size-6 shrink-0 overflow-hidden ..."><Avatar ... /></div>`) so `h-full w-full` fills the wrapper cleanly.

## Pitfall 33: Copying External Handoff/Spec Shortcodes Into `DESIGN.md` & Svelte (Occurrences: 1)

- **Trigger**: Porting CSS tokens, `@keyframes`, `@utility` classes, `data-*` hooks, or JS math helpers from an external HTML prototype/handoff spec into `DESIGN.md` or `src/ui/`.
- **Wrong Behavior**: Preserving prototype prefixes (`ch-*`, `f6-*`, `a1-*`, `u1-*`, `em-*`) or terse math/DOM abbreviations (`uid`, `pts`, `pct`, `nx`/`ny`/`ux`/`uy`, `raf_id`).
- **Correct Behavior**: Translate every imported token, keyframe, utility, attribute, and identifier into full-word domain names (`--card-hover-*`, `card-hover-*`, `component_id`, `outer_points`, `normalized_x`, `pupil_x`, `animation_frame_id`) before committing to `DESIGN.md` or `src/`.

## Pitfall 34: `:focus-within` Trapping Cards in Hover State & `Button variant="bare"` Stripping Borders (Occurrences: 1)

- **Trigger**: Adding keyboard parity to hover-revealed card overlays (`CardHover.svelte`, `EntityCard.svelte`) where `CardHand` restores focus on close, or styling custom buttons with `<Button variant="bare">`.
- **Wrong Behavior**: Using `group-focus-within/card:` and unguarded `onfocusin` (mouse clicks and programmatic focus restore lock newly selected cards into dimmed hover/HUD state); passing bare `border border-signature/55` to `<Button variant="bare">` (silently killed by `Button.svelte`'s `border-none bg-transparent p-0`).
- **Correct Behavior**: Use `group-focus-visible/card:` + `group-has-focus-visible/card:` (and `:focus-visible, :has(:focus-visible)` in `DESIGN.md`) and guard `onfocusin` with `matches(":focus-visible")`. When styling `<Button variant="bare">`, override with `border! border-solid!` / `bg-[...]!` / `px-*!` or use standard `Button` sizes (`h-10` / `size="md"`).

## Pitfall 35: `bits-ui` v2 `Select` Trigger Typeahead Hijacking Embedded Search Inputs (Occurrences: 1)

- **Trigger**: Embedding a filter `<input>` inside `Select.Content` (`Dropdown.svelte`) while `Select.Trigger` remains the active focus target.
- **Wrong Behavior**: Relying only on `onOpenAutoFocus` or a single `requestAnimationFrame` on open (releasing the mouse button fires `click` on `Select.Trigger` afterward and steals focus back, letting `Select.Trigger`'s `domTypeahead` jump to options instead of typing), or attaching a global `window` capture `keydown` listener per mounted instance.
- **Correct Behavior**: Combine an `$effect` (`requestAnimationFrame` focus when `open && is_searchable && search_input_el`), a `Select.Trigger` `onclick` focus handoff (`requestAnimationFrame(focus_search_input)`), and a `Select.Trigger` `onkeydown` handler that forwards printable keys (`e.preventDefault()`, `e.stopPropagation()`, appends to `search_query`, focuses the `<input>`), alongside input-level `onkeydown` `e.stopPropagation()` for printable/editing keys.

## Pitfall 36: Scaling `html` `font-size` Above `1rem` Inflates Layout Spacing (Occurrences: 1)

- **Trigger**: Raising `--text-standard` (e.g., to `1.125rem` / `18px` for `type-body`) in [DESIGN.md](../../../DESIGN.md) `@layer base`.
- **Wrong Behavior**: Applying `font-size: var(--text-standard)` to `html, body` together, which redefines `1rem` to `18px`, inflates every `rem`-based spacing/card/padding token, and compounds `1.125rem` into `20.25px`.
- **Correct Behavior**: Keep `html` at the browser root `1rem` (`16px`) and apply `font-size: var(--text-standard); line-height: var(--text-standard--line-height);` on `body` only.
