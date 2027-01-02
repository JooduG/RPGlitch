# Motion Pitfalls & Empirical Scar Tissue

> Pre-flight failure catalog for RPGlitch motion engineering. Read every entry before modifying `DESIGN.md` motion rules, `@media` motion helpers, or View Transitions.

---

## Pitfall 1: Mixing `view-transition-name` with Svelte Transition Directives (Occurrences: 1)

- **Trigger**: Swapping cards, opening modals, or toggling backdrops (`EntityCard.svelte`, `Backdrop.svelte`) during `document.startViewTransition`.
- **Wrong Behavior**: Keeping `view-transition-name` bound while a clone flight runs, or placing a standard Svelte fade on a backdrop owned by a View Transition, captures overlapping snapshots and leaves frozen double ghosts.
- **Correct Behavior**: Clear `transition_name` to `undefined` (and call `style.removeProperty("view-transition-name")` on active DOM nodes) when clone flights run (`EntityCard.svelte`), and pass `class="profile"` on `<Backdrop>` so its internal 0ms `profile_transition` lets the View Transition crossfade the backdrop.

## Pitfall 2: Calling Raw `document.startViewTransition()` Instead of `guarded_transition()` (Occurrences: 1)

- **Trigger**: Animating view changes (`Storyboard` <-> `Storymode`), card swaps, or profile opens in UI/state controllers.
- **Wrong Behavior**: Invoking `document.startViewTransition()` directly skips the `_transition_state.active` single-flight concurrency lock, unsupported-browser synchronous fallback, `flushSync()` coordination, and `.is-switching-view` / `.is-swapping-card` / `.is-profile-*` root scoping classes.
- **Correct Behavior**: Always call `guarded_transition(callback, { className })` from `@utils` (`src/utils/dom.js`), flushing Svelte 5 DOM updates via `flushSync()` immediately before or inside `callback`.

## Pitfall 3: Unguarded CSS Transitions Under Reduced Motion (Occurrences: 1)

- **Trigger**: Adding custom `duration-*` transitions or using `<Backdrop>` without `class="profile"`.
- **Wrong Behavior**: Assuming `DESIGN.md` media queries suppress every CSS transition. `DESIGN.md` sets `0.01ms` only on `animation-duration` and `::view-transition-*` — not CSS `transition-duration` or non-profile `Backdrop` `fade(150)`.
- **Correct Behavior**: `fly_card_in`, `fly_card_out`, and `fly_storyboard_cards_into_prologue` guard `motion.is_reduced` internally; explicitly handle `motion.is_reduced` on continuous/custom CSS `transition-*` elements when instant suppression is required.

## Pitfall 4: Static Scanner Rejections & Token Drift (`audit-design.js`, ESLint, `--transition-duration-*`) (Occurrences: 1)

- **Trigger**: Authoring hover transforms, popovers, accordions, easing classes, `resolve_ms()` calls, or custom utility names in `.css` / `.svelte` / `.js` files.
- **Wrong Behavior**: Writing hover `transform` rules in themes (`THEME_HOVER_TRANSFORM` blocking `[HERESY]`); triggering `audit-design.js` `[ADVICE]` rules (`scale-0` `MOTION_SCALE_ZERO`, `transition-all` `MOTION_TRANSITION_ALL`, `ease-in` `MOTION_EASE_IN`, inline `transition: width/height/top/left/margin/padding` `MOTION_LAYOUT_PROPS`); using unregistered utility/keyframe names absent from `DESIGN.md` / `src/media/design.css`; or calling `resolve_ms("--duration-*")`, which does not exist in `design.css` and silently falls back to defaults.
- **Correct Behavior**: Use compiled `DESIGN.md` utilities (`duration-fast`, `ease-drawer`, `active:scale-sink`) and `--transition-duration-*` tokens, start floating overlays at `scale` `0.95`, build collapsible panels with CSS Grid `grid-rows-[0fr]` / `grid-rows-[1fr]`, and verify with `pnpm run audit:design`.

## Pitfall 5: CSS Hover Transitions Fighting Kinetic Actions & Missing Duration Shorthands (Occurrences: 1)

- **Trigger**: Attaching `pulse`, `roll`, `shimmy`, or `stab` to interactive buttons (`Button.svelte`), or writing inline CSS `transition:` strings (`Profile.svelte`).
- **Wrong Behavior**: Allowing CSS `transition-[...,transform,...]` to fight active WAAPI/Spring transforms produces competing transform interpolation; passing only `var(--ease-drawer)` in an inline CSS `transition:` string leaves `transition-duration` at `0s`.
- **Correct Behavior**: Keep interactive primitives aligned with `Button.svelte`'s kinetic suppression selectors (`data-[kinetic=true]:active:scale-100`, `data-[kinetic=true]:transition-[background-color,color,box-shadow,filter,border-color]`, and `data-[kinetic=true]:hover:scale-100` on flank controls), and always pair duration + easing tokens in inline CSS transitions (e.g., `var(--transition-duration-standard) var(--ease-drawer)`).

## Pitfall 6: Uncleaned `$effect.root`, Animation Races, Fallback Desyncs, or Overlapping Flights (Occurrences: 1)

- **Trigger**: Implementing Spring-driven actions (`roll`), rapidly re-hovered WAAPI actions (`pulse`, `shimmy`, `stab`), pairing `setTimeout` fallbacks with `animationend`/`transitionend`, or launching rapid Storyboard -> Prologue transitions (`fly_storyboard_cards_into_prologue`).
- **Wrong Behavior**: Spawning `$effect.root` without invoking its disposer in `destroy()`, letting hover triggers clash with active return animations, setting a fallback `setTimeout` `<= CSS_DURATION` (cutting off the final animation frames), treating synchronous `fly_card_out` (`returns void`) as awaitable, or launching overlapping fixed-clone prologue transfers.
- **Correct Behavior**: Invoke the `cleanup_effect` disposer in `destroy()`, cancel active WAAPI handles before launching replacements, set fallback `setTimeout` delays strictly `> CSS_DURATION` (e.g., `CSS_DURATION + 50ms`), rely on `fly_storyboard_cards_into_prologue()`'s automatic internal `_begin_flight_running` guard (non-exported) to serialize prologue transfers, and avoid awaiting `fly_card_out`.

## Pitfall 7: Overlay-to-Overlay Handoff Collisions (Card-Hand -> Modal) (Occurrences: 1)

- **Trigger**: Opening a modal or secondary drawer from inside an active card-hand drawer or context menu on the same synchronous tick.
- **Wrong Behavior**: Playing a card eject animation (`350ms`), sliding the card-hand down (`300ms`), and fading out the card-hand backdrop (`150ms`) while simultaneously fading in a blurred modal backdrop (`150ms`) and rising the modal content (`300ms`). This forces the GPU to recalculate a 16px Gaussian blur every frame against moving geometry, causing compositor frame drops.
- **Correct Behavior**: Skip leaf launch animations on action cards, snap the card-hand closed instantly or let it sit stationary beneath the incoming modal backdrop, and stagger surface transitions.

## Pitfall 8: Non-Morph View Transitions (`guarded_transition` on Actions) (Occurrences: 1)

- **Trigger**: Calling `guarded_transition()` inside a button or action card click handler that opens a modal, dropdown, or configuration panel instead of executing a 1:1 shared-element DOM slot morph.
- **Wrong Behavior**: Freezing the full-screen viewport for a View Transition snapshot when nothing is morphing across DOM nodes, causing phantom `::view-transition-new` ghost layers to render over active UI components.
- **Correct Behavior**: Restrict `guarded_transition()` exclusively to root view switches and true canonical `view-transition-name` slot swaps (`card-slot-*`, `entity-morph-fractal`, `unified-console`).

## Pitfall 9: React-Style `$effect` + `requestAnimationFrame` + `setTimeout` Mount State Machines (Occurrences: 1)

- **Trigger**: Implementing component entry/exit animations in Svelte by pairing booleans (`render_active`, `is_visible`), calling `requestAnimationFrame` inside `$effect`, and cleaning up with manual `setTimeout`.
- **Wrong Behavior**: Triggering single-frame race conditions where entering surfaces pop in without animating (because browser paint batches the initial state before `is_visible` flips), and creating un-cancellable timer leaks on rapid re-toggling.
- **Correct Behavior**: Delete manual mount state machines entirely. Use Svelte's native `in:` / `out:` directives (`overlay_in`, `overlay_out`) or CSS Grid row collapse (`grid-rows-[0fr]` / `grid-rows-[1fr]`) so Svelte owns the DOM lifecycle.

## Pitfall 10: 3D `preserve-3d` Flip Clipping, Mid-Exit State Snap & Flip-to-Void Dismissal (Occurrences: 1)

- **Trigger**: Flipping a hover preview card 180° to an interactive `ContextMenu` backside (`[data-card-flip-rotor]` in `App.svelte` / `Tooltip.svelte`) and animating its dismissal.
- **Wrong Behavior**: Letting front and back faces use mismatched border radii or active `backdrop-blur-md` inside a `preserve-3d` rotor (breaks `backface-visibility: hidden` in Chromium); binding the rotor directly to live `tooltip_state` instead of an exit-held `display_snapshot` (causes the card to snap back to the front face mid-fade); or scaling a flipped card (`180deg`) flat down on close instead of continuing the rotation.
- **Correct Behavior**: Enforce identical `rounded-standard` and `backface-hidden` on both faces, freeze content in `display_snapshot` while `open` transitions out, and animate `data-closing="true"` forward from `rotateY(180deg)` to `rotateY(270deg) scale(0.92)` with `opacity: 0` so the card turns edge-on into nothing without flashing the front face (and collapse via `transition: none !important` when `motion.is_reduced` is true).

## Pitfall 11: Re-Targeting a Singleton Floating Portal on the Same Tick as `unpin_tooltip()` (Occurrences: 1)

- **Trigger**: Switching a singleton `Tooltip.Root` from a pinned 3D card-back menu on entity A to a hover preview on entity B (`Tooltip.svelte`).
- **Wrong Behavior**: Calling `unpin_tooltip()` (`active = false`, `pinned = false`) and immediately calling `show_tooltip(newNode, ..., { delay: 0 })` (`active = true`) in the same synchronous tick. Svelte coalesces `active` to remain `true`, aborting the exit transition, keeping the old anchor coordinates while Floating UI recalculates, and visibly rotating entity A's context menu backward (`180deg -> 0deg`) over entity B.
- **Correct Behavior**: Stage the handoff: require a short hover dwell (`150ms`) to ignore accidental cursor fly-bys, call `unpin_tooltip()` so entity A completes its `250ms` flip-to-void exit and unmounts, and only mount entity B's fresh `rotateY(0deg)` preview after the exit window (`260ms`) if the pointer is still over entity B.

## Pitfall 12: Clone-to-Slot Handoff Flicker from Mid-Transition Destination Card (Occurrences: 1)

- **Trigger**: Landing a `fly_card_in` clone onto a destination `EntityCard` slot (`CardHand.svelte` / `Storyboard.svelte.js` -> `Storyboard.svelte`) transitioning from empty (`opacity-60`, slate border) to filled (`opacity-100`, signature border), or swapping an occupied slot.
- **Wrong Behavior**: Removing the opaque flying clone while the real destination card underneath is still mid-transition (`opacity` ~0.65, border mid-ramp) or clearing `opacity: 0` before `await tick()` flushes the new entity, causing a visible brightness/opacity dip or old-card flash — or iterating on visual guesses instead of profiling per-frame computed styles.
- **Correct Behavior**: Commit the new entity synchronously before flight, hide the newly rendered destination `[data-card-root]` during flight, and in `on_land` `await tick()`, reveal it, and snap `[data-card-root]` and its inner wrapper to their final state (`transition: none` + `void offsetWidth`), restoring `transition = ""` after two `requestAnimationFrame` ticks. For elusive visual flickers, profile per-frame computed styles in the browser before making speculative edits.

## Pitfall 13: Svelte Scoped `@keyframes` vs. Tailwind `animate-[...]` & `no-unknown-classes` (Occurrences: 1)

- **Trigger**: Defining `@keyframes` inside a Svelte `<style>` block and applying it via Tailwind's `animate-[name_...]` utility or a custom CSS class (`ChatBubble.svelte`).
- **Wrong Behavior**: Svelte hashes component-scoped `@keyframes` names, so Tailwind's `animate-[blink_...]` silently fails to animate; switching to a custom class (`.cursor-blink`) fails `better-tailwindcss/no-unknown-classes`.
- **Correct Behavior**: Bind a `data-*` attribute (e.g., `data-blink={!motion.is_reduced ? "true" : undefined}`) and target `[data-blink="true"]` inside `<style>` so Svelte scopes both `animation:` and `@keyframes` together without lint errors.

## Pitfall 14: `bits-ui` Inline `style` Overrides & Async `Avatar` `display: none` (Occurrences: 1)

- **Trigger**: Styling `bits-ui` primitives that inject inline `style` attributes (`ScrollArea.Scrollbar` sets `position: absolute`) or using `bits-ui` `Avatar` for cached/local portraits (`Avatar.svelte`).
- **Wrong Behavior**: Applying Tailwind `fixed` without `!` is silently overridden by `bits-ui`'s inline `position: absolute`; using `bits-ui` `Avatar` forces `display: none` until an async `new Image().onload` + `setTimeout(delayMs)` completes, causing sequential pop-in delays on cached avatars.
- **Correct Behavior**: Use Tailwind v4 `!important` modifiers (`fixed!`) when overriding `bits-ui` inline positioning, and use a direct native `<img>` + `onerror` initials fallback in `Avatar.svelte` for frame-0 rendering.

## Pitfall 15: Stray Space in `:root` View Transition Selectors (Occurrences: 1)

- **Trigger**: Scoping `::view-transition-group(...)`, `::view-transition-old(...)`, or `::view-transition-new(...)` to a root state class (e.g. `:root.is-swapping-card`, `:root.is-profile-opening-*`).
- **Wrong Behavior**: Leaving a space between `:root.<class>` and `::view-transition-*` (`:root.is-swapping-card ::view-transition-old(...)`), which parses as a descendant combinator and never matches.
- **Correct Behavior**: Attach `::view-transition-*` directly to `:root.<class>` with zero space (`:root.is-swapping-card::view-transition-old(...)`).

## Pitfall 16: Toggling `position: absolute` <-> `relative` on a Collapsing Drawer/Console (Occurrences: 1)

- **Trigger**: A bottom-anchored panel or console (`Console.svelte`) that expands upward (`absolute bottom-0`) and collapses via CSS Grid (`grid-rows-[1fr]` -> `grid-rows-[0fr]`).
- **Wrong Behavior**: Switching back to `position: relative` on frame 0 when `panel_open` turns `false` teleports the still-tall collapsing panel downward off-screen before the collapse transition finishes.
- **Correct Behavior**: Keep `md:absolute md:bottom-0` in both open and closed states inside a `relative` wrapper with explicit `min-height` (and `items-start` on the grid cell when top-edge alignment is desired) so `bottom: 0` never snaps during collapse.

---

## Pitfall 17: Importing Generic Motion Advice Over Local Law (Occurrences: 1)

- **Trigger**: Applying recommendations from generic AI-RP/web motion reports (spring-physics guides, design-system token tables, View Transition tutorials) directly to RPGlitch surfaces.
- **Wrong Behavior**: Adding underdamped overshoot springs (ζ ≈ 0.6–0.85), calling raw `document.startViewTransition()`, adopting a 0 ms tier for high-frequency controls, animating streamed prose word-by-word, or permitting theme hover transforms — each silently violates a lane invariant, the zero-overshoot rule, or the `guarded_transition()` single-flight contract. See [report-precedence.md](./references/report-precedence.md) for the adopted/rejected ledger.
- **Correct Behavior**: Treat external reports as references, not amendments. Local empirical rules (this skill + PITFALLS) govern: springs stay critically damped for UI, View Transitions go through `guarded_transition()` on true slot morphs only, the 150 ms fast token stays the high-frequency floor, live token streaming carries no per-word motion, and hover transforms stay banned in theme CSS.

## Pitfall 18: Tailwind v4 `scale-*` Mismatch With `transition-[transform]` & Unsynced Hover Durations (Occurrences: 1)

- **Trigger**: Animating hover scale on SVG `<g>` or card elements with Tailwind v4 `scale-*` utilities (`scale-pulse`, `scale-[1.06]`) alongside custom hover transitions.
- **Wrong Behavior**: Pairing `group-hover/card:scale-*` with `[transition:transform_...]` (Tailwind v4 `scale-*` writes the individual CSS `scale` property, not `transform`, so the scale snaps instantly) or mixing hardcoded `320ms`/`360ms`/`420ms` durations across sibling border/glow/icon/label hover transitions.
- **Correct Behavior**: Pair Tailwind v4 `scale-*` utilities with `transition-[scale]` and synchronize all sibling hover transitions on a surface to shared `DESIGN.md` tokens (`duration-standard` / `--transition-duration-standard`, `duration-fast`, `ease-out` / `--ease-out`, `scale-pulse`).

## Pitfall 19: Deferring State Commits to `on_land` & Destructive Pick-Up Races (Occurrences: 1)

- **Trigger**: Selecting or replacing Storyboard entities with `fly_card_in` / `fly_card_out` (`CardHand.svelte`, `Storyboard.svelte.js`).
- **Wrong Behavior**: Committing `app.select_entity()` inside `fly_card_in`'s `on_land` callback while closing the modal immediately and guarding clicks with `flight_active`, reading mutable `card_hand_type` inside async callbacks, or clearing `app.selected_<type> = null` in `pick_up_slot()` while running `fly_card_out`. Rapid clicks are dropped, mid-flight slot switches mis-route selections, cancelling pick-up loses the original selection, and competing flights fight over inline `opacity`/`transition`.
- **Correct Behavior**: Make selection atomic (state first, animation as pure decoration): capture `slot_type` and DOM rects synchronously, commit `app.select_entity(slot_type, entity)` immediately, pass an `AbortSignal` to `fly_card_in` and cancel pending flights on Escape/backdrop/re-select, and keep `app.selected_<type>` intact in `pick_up_slot()` until a replacement is committed.
