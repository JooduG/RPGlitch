<script module>
  const EYE_PATH = "M3 12C6.5 8.5 9.2 6.5 12 6.5C14.8 6.5 17.5 8.5 21 12C17.5 15.5 14.8 17.5 12 17.5C9.2 17.5 6.5 15.5 3 12Z";
  const PUPIL_PATH = "M9.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0";
  const IRIS_HEXAGON_PATH = "M12 9L14.6 10.5V13.5L12 15L9.4 13.5V10.5Z";
  const TEARDROP_PATH = "M12 3C15.5 6.5 17.5 9.2 17.5 12C17.5 14.8 15.5 17.5 12 21C8.5 17.5 6.5 14.8 6.5 12C6.5 9.2 8.5 6.5 12 3Z";
  const FRACTAL_SPIRAL_EXTENDED = "M12 21.4C7.5 20.5 6.5 15.6 6.5 12A4.5 4.5 0 0 1 15.5 12A3 3 0 0 1 9.5 12A1.75 1.75 0 0 1 13 12";

  let morph_epoch = $state(0);

  function claim_morph_epoch() {
    morph_epoch += 1;
    return morph_epoch;
  }
</script>

<script>
  /**
   * @file src/ui/organisms/EntityCard.svelte
   * Unified card component supporting library fan, storyboard slot, badge, and message variants.
   */
  import { onDestroy } from "svelte";
  import { Avatar, Icon } from "@atoms";
  import { motion } from "@media";
  import { BracketList, MacroText } from "@molecules";
  import { app, session } from "@state";
  import { entity_avatar_props, get_signature_color } from "@utils";
  import CardHover from "./CardHover.svelte";

  /**
   * @typedef {Object} Props
   * @property {"library" | "slot" | "message" | "badge"} [variant]
   * @property {any} [entity]
   * @property {"ai" | "user" | "fractal"} [type]
   * @property {boolean} [disabled]
   * @property {string | null} [unavailable_reason]
   * @property {string} [role_label]
   * @property {string} [icon]
   * @property {() => void} [onclick]
   * @property {any} [description_owner]
   * @property {Array<{ key: string, value: string, is_hidden?: boolean }> | null} [bracket_items]
   * @property {boolean} [incoming_only]
   * @property {boolean} [preview]
   * @property {Array<{ label: string, icon?: string, disabled?: boolean, handler?: () => void }>} [actions]
   */

  /** @type {Props} */
  let {
    variant = "library",
    entity = undefined,
    type = "ai",
    disabled = false,
    unavailable_reason = null,
    role_label = "",
    icon = "",
    onclick = undefined,
    description_owner = null,
    bracket_items = null,
    incoming_only = false,
    preview = false,
    actions = [],
  } = $props();

  const component_id = $props.id();
  let is_pressing = $state(false);
  let fractal_storymode_ratio = $state("4 / 3");
  let my_morph_epoch = $state(0);
  let empty_pointer_frame_id = 0;
  let pending_empty_pointer = null;

  // --- LAYOUT & MODE DERIVATIONS ---
  const is_empty = $derived(!entity);
  const is_fractal = $derived(type === "fractal");
  const is_library = $derived(variant === "library");
  const is_message = $derived(variant === "message");
  const is_badge = $derived(variant === "badge");
  const is_storymode_fractal = $derived(is_fractal && app.view === "storymode" && !is_library && !is_message && !is_badge);
  const is_filled_slot = $derived(variant === "slot" && !is_empty && !disabled && !preview);
  const is_empty_slot = $derived(variant === "slot" && is_empty && !disabled && !preview);
  const has_trinity_hover = $derived(is_filled_slot || (is_message && !is_empty && !disabled && !preview && actions.length > 0));
  const track_empty_user = $derived(is_empty_slot && type === "user" && !motion.is_reduced);
  const signature_color = $derived(
    is_badge || is_empty_slot ? "var(--color-gunmetal)" : get_signature_color(entity, is_library ? undefined : "var(--color-gunmetal)"),
  );
  const name = $derived(entity?.name || "Untitled");

  const has_brackets = $derived(Array.isArray(bracket_items) && bracket_items.length > 0);
  const total_bracket_chars = $derived(
    has_brackets ? bracket_items.reduce((sum, item) => sum + String(item?.key || "").length + String(item?.value || "").length, 0) : 0,
  );
  const hide_title_for_brackets = $derived(!incoming_only && is_library && has_brackets && (bracket_items.length > 1 || total_bracket_chars > 75));
  const show_description = $derived(!is_empty && !incoming_only && !has_brackets && !is_library && !is_message && !is_badge && app.view !== "storymode");
  const needs_macro_context = $derived(has_brackets || show_description);
  const has_nested_interactives = $derived(has_brackets || show_description);
  const is_heading_action = $derived(has_nested_interactives && !disabled && !preview);

  const display_entities = $derived.by(() => {
    if (!needs_macro_context) return null;
    return {
      AI: session.active_ai || app.selected_ai,
      USER: session.active_user || app.selected_user,
      FRACTAL: session.active_fractal || app.selected_fractal,
      ALL: [session.active_ai, session.active_user, session.active_fractal, ...(app.characters || []), ...(app.fractal_list || [])].filter(Boolean),
    };
  });

  const aria_label = $derived(
    is_library ?
      is_empty ? role_label || "Create New"
      : disabled ? `${name}: ${unavailable_reason || "Already selected"}`
      : `Select ${name}`
    : is_empty ? `Select ${role_label}`
    : is_filled_slot ? `Change ${name}`
    : `Open ${name} profile`,
  );

  const empty_icon = $derived(
    icon ? icon
    : is_library && role_label.toLowerCase().includes("import") ? "download"
    : is_library ? "plus"
    : is_fractal ? "fractal"
    : type === "user" ? "user"
    : "ai",
  );

  const empty_pen_width = $derived(is_library ? "calc(var(--text-small) * 0.15)" : "calc(2rem * 0.15)");

  const transition_name = $derived.by(() => {
    if (app.control_panel_open || app.card_hand.open || app.profile_open || app.suppress_card_transitions) return undefined;
    if (app.transitioning_profile) {
      if (is_library || is_badge) return undefined;
      return entity?.id === app.transition_target_id && my_morph_epoch === morph_epoch ? `card-slot-${type}` : undefined;
    }
    return is_library || is_message || is_badge ? undefined : `card-slot-${type}`;
  });

  $effect(() => {
    if (!is_storymode_fractal) return;
    function update_ratio() {
      const probe = document.createElement("div");
      probe.style.cssText = "position:absolute;visibility:hidden;width:var(--spacing-fractal-card-width);height:var(--spacing-fractal-card-height);";
      document.body.appendChild(probe);
      const { offsetWidth: fw, offsetHeight: fh } = probe;
      probe.remove();
      if (fw > 0 && fh > 0) fractal_storymode_ratio = `${fw} / ${fh}`;
    }
    update_ratio();
    window.addEventListener("resize", update_ratio);
    return () => window.removeEventListener("resize", update_ratio);
  });

  // --- INTERACTION ---
  function handle_select() {
    if (disabled) return;
    my_morph_epoch = claim_morph_epoch();
    onclick?.();
  }

  function handle_card_keydown(e) {
    if (e.target !== e.currentTarget || preview || disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      handle_select();
    }
  }

  function handle_contextmenu(event) {
    if (disabled || preview || is_badge) return;
    event.preventDefault();
  }

  function handle_empty_pointer_move(event) {
    pending_empty_pointer = { client_x: event.clientX, client_y: event.clientY, element: event.currentTarget };
    if (empty_pointer_frame_id) return;
    empty_pointer_frame_id = requestAnimationFrame(() => {
      empty_pointer_frame_id = 0;
      const point = pending_empty_pointer;
      if (!point) return;
      const bounds = point.element.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const normalized_x = (point.client_x - bounds.left) / bounds.width;
      const normalized_y = (point.client_y - bounds.top) / bounds.height;
      const pupil_x = Math.max(-2.1, Math.min(2.1, (normalized_x - 0.5) * 4.2));
      const pupil_y = Math.max(-1.1, Math.min(1.1, (normalized_y - 0.5) * 2.2));
      point.element.style.setProperty("--card-hover-pupil-x", `${pupil_x.toFixed(2)}px`);
      point.element.style.setProperty("--card-hover-pupil-y", `${pupil_y.toFixed(2)}px`);
    });
  }

  function handle_empty_pointer_leave(event) {
    pending_empty_pointer = null;
    is_pressing = false;
    event.currentTarget.style.setProperty("--card-hover-pupil-x", "0px");
    event.currentTarget.style.setProperty("--card-hover-pupil-y", "0px");
  }

  onDestroy(() => {
    if (empty_pointer_frame_id) cancelAnimationFrame(empty_pointer_frame_id);
  });

  const EMPTY_PLAY =
    "group-hover/card:[animation-play-state:running] group-focus-visible/card:[animation-play-state:running] group-has-focus-visible/card:[animation-play-state:running]";
  const EMPTY_PAUSED = "[animation-play-state:paused]";

  let card_class = $derived([
    "group group/card @container relative isolate overflow-visible border border-signature bg-gunmetal/25 shadow-standard transition duration-standard ease-in-out outline-none select-none motion-reduce:transition-none after:pointer-events-none after:absolute after:inset-0 after:z-10 after:rounded-[inherit] after:border after:border-transparent after:shadow-[inset_0_0_0_1px_transparent] after:transition after:duration-standard after:ease-in-out after:motion-reduce:transition-none",
    preview ? "pointer-events-none rounded-standard" : (
      [
        "cursor-pointer rounded-none backdrop-blur-haze active:scale-sink active:brightness-dim motion-reduce:active:scale-100 md:rounded-standard",
        is_empty ?
          is_empty_slot ? "border-frisk/20 hover:border-frisk/45 hover:bg-gunmetal/35"
          : "hover:border-frisk/60 hover:bg-gunmetal/40"
        : ["hover:border-signature hover:brightness-glow", !is_badge && !is_library && "hover:scale-lift motion-reduce:hover:scale-100"],
      ]
    ),
    !disabled && !preview && !is_badge && !has_nested_interactives && "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
    disabled ?
      [
        "transform-none! border-white/15 bg-transparent opacity-85 shadow-none! grayscale-[0.6] filter after:border-transparent after:shadow-none",
        is_library ? "cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" : "pointer-events-none",
      ]
    : !preview &&
      (is_empty_slot ?
        "hover:shadow-[0_0_26px_oklch(from_var(--color-frisk)_l_c_h/0.10)] hover:after:border-frisk/45 hover:after:shadow-[inset_0_0_0_1px_oklch(from_var(--color-frisk)_l_c_h/0.18)]"
      : "hover:shadow-[0_0_calc(var(--spacing-unit)*4)_color-mix(in_oklch,var(--color-signature)_15%,transparent)] hover:after:border-(--color-signature,var(--color-frisk)) hover:after:shadow-[inset_0_0_0_1px_var(--color-signature,var(--color-frisk))]"),
    is_pressing && !disabled && !preview && "scale-sink border-signature motion-reduce:scale-100",
    is_library &&
      (is_fractal ?
        "h-[calc(var(--spacing-fractal-card-height)*0.5)] w-[calc(var(--spacing-fractal-card-width)*0.5)]"
      : "h-[calc(var(--spacing-character-card-height)*0.5)] w-[calc(var(--spacing-character-card-width)*0.5)]"),
    !is_library && !is_storymode_fractal && "h-full w-full",
    is_badge &&
      "aspect-square group-data-[state=open]/trigger:scale-[calc(1+(var(--scale-lift)-1)*5)] group-data-[state=open]/trigger:border-signature group-data-[state=open]/trigger:shadow-[0_0_calc(var(--spacing-unit)*4)_color-mix(in_oklch,var(--color-signature)_15%,transparent)] group-data-[state=open]/trigger:brightness-glow group-data-[state=open]/trigger:after:border-(--color-signature,var(--color-frisk)) group-data-[state=open]/trigger:after:shadow-[inset_0_0_0_1px_var(--color-signature,var(--color-frisk))] hover:scale-[calc(1+(var(--scale-lift)-1)*5)] motion-reduce:group-data-[state=open]/trigger:scale-100 motion-reduce:hover:scale-100",
    !is_library &&
      !is_message &&
      !is_badge &&
      (is_fractal ? app.view !== "storymode" && "md:h-fractal-card-height md:w-fractal-card-width" : "md:h-character-card-height md:w-character-card-width"),
    app.profile_open && app.editing_entity?.id === entity?.id && !is_library && !is_badge && "opacity-0",
    is_storymode_fractal && "h-auto w-character-card-width",
  ]);
</script>

{#snippet card_content()}
  <div
    class={[
      "@container-size pointer-events-auto relative h-full w-full overflow-hidden rounded-[inherit] transition-opacity duration-standard ease-in-out motion-reduce:transition-none [&_img]:h-full [&_img]:w-full [&_img]:object-cover",
      disabled ? "opacity-20 grayscale filter"
      : incoming_only ? "opacity-muted grayscale"
      : is_empty ?
        is_empty_slot ? "flex flex-col items-center justify-center pb-10 text-frisk"
        : [
            "flex flex-col items-center justify-center gap-standard text-frisk opacity-35 group-hover/card:opacity-80",
            is_badge ? "pb-3 group-data-[state=open]/trigger:opacity-80" : "pb-5",
          ]
      : "opacity-100",
    ]}>
    {#if !is_empty}
      <Avatar {...entity_avatar_props(entity)} {signature_color} />
    {:else if is_empty_slot}
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_50%_44%,oklch(from_var(--color-frisk)_l_c_h/0.12)_0%,transparent_62%)] opacity-0 transition-opacity duration-420 ease-out group-hover/card:opacity-100 group-focus-visible/card:opacity-100 group-has-focus-visible/card:opacity-100 motion-reduce:transition-none">
      </div>
      <svg
        data-empty-slot-icon={type}
        viewBox="0 0 420 420"
        aria-hidden="true"
        class={[
          "pointer-events-none absolute top-[44%] left-1/2 z-10 aspect-square -translate-x-1/2 -translate-y-1/2 overflow-visible",
          is_fractal ? "w-[101cqmax]" : "w-[110cqmax]",
        ]}>
        <g
          class="origin-[210px_210px] [transition:transform_420ms_var(--ease-drawer)] group-hover/card:scale-[1.06] group-focus-visible/card:scale-[1.06] group-has-focus-visible/card:scale-[1.06] motion-reduce:transition-none">
          {#if type === "ai"}
            <g transform="translate(210 210) scale(4.2) translate(-12 -12)">
              <path
                d={EYE_PATH}
                fill="none"
                stroke-width="1.3"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="stroke-[oklch(from_var(--color-frisk)_l_c_h/0.44)] [transition:stroke_320ms_var(--ease-out),filter_360ms_var(--ease-out)] group-hover/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-hover/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-has-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-has-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))]" />
              <g class="origin-[12px_12px] animate-[card-hover-process-scan_7.2s_var(--ease-mech)_infinite] {EMPTY_PAUSED} {EMPTY_PLAY}">
                <path
                  d={IRIS_HEXAGON_PATH}
                  fill="none"
                  stroke-width="1.3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="origin-[12px_12px] animate-[card-hover-iris-focus_7.2s_var(--ease-mech)_infinite] stroke-[oklch(from_var(--color-frisk)_l_c_h/0.44)] [transition:stroke_320ms_var(--ease-out),filter_360ms_var(--ease-out)] group-hover/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-hover/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-has-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-has-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] {EMPTY_PAUSED} {EMPTY_PLAY}" />
              </g>
            </g>
          {:else if type === "fractal"}
            <defs>
              <clipPath id={`${component_id}-empty-fractal-clip`}>
                <path d={TEARDROP_PATH} />
              </clipPath>
            </defs>
            <g transform="translate(210 210) scale(4.3) translate(-12 -12)">
              <g class="origin-[12px_12px] animate-[card-hover-gentle-breathe_5.2s_ease-in-out_infinite] {EMPTY_PAUSED} {EMPTY_PLAY}">
                <g clip-path={`url(#${component_id}-empty-fractal-clip)`}>
                  <path
                    d={FRACTAL_SPIRAL_EXTENDED}
                    fill="none"
                    stroke-width="1.3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="origin-[12px_12px] animate-[card-hover-transform-rotate-full_6.4s_linear_infinite] stroke-[oklch(from_var(--color-frisk)_l_c_h/0.44)] [transition:stroke_320ms_var(--ease-out),filter_360ms_var(--ease-out)] group-hover/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-hover/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-has-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-has-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] {EMPTY_PAUSED} {EMPTY_PLAY}" />
                </g>
                <path
                  d={TEARDROP_PATH}
                  fill="none"
                  stroke-width="1.3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="stroke-[oklch(from_var(--color-frisk)_l_c_h/0.44)] [transition:stroke_320ms_var(--ease-out),filter_360ms_var(--ease-out)] group-hover/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-hover/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-has-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-has-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))]" />
              </g>
            </g>
          {:else}
            <g transform="translate(210 210) scale(4.2) translate(-12 -12)">
              <g class="origin-[12px_12px] animate-[card-hover-natural-blink_5.4s_ease-in-out_infinite] {EMPTY_PAUSED} {EMPTY_PLAY}">
                <path
                  d={EYE_PATH}
                  fill="none"
                  stroke-width="1.3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="stroke-[oklch(from_var(--color-frisk)_l_c_h/0.44)] [transition:stroke_320ms_var(--ease-out),filter_360ms_var(--ease-out)] group-hover/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-hover/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-has-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-has-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))]" />
                <g
                  class="transform-[translate(var(--card-hover-pupil-x,0px),var(--card-hover-pupil-y,0px))] transition-transform duration-110 ease-[cubic-bezier(0.22,1,0.36,1)]">
                  <path
                    d={PUPIL_PATH}
                    fill="none"
                    stroke-width="1.3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="stroke-[oklch(from_var(--color-frisk)_l_c_h/0.44)] [transition:stroke_320ms_var(--ease-out),filter_360ms_var(--ease-out)] group-hover/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-hover/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))] group-has-focus-visible/card:stroke-[oklch(from_var(--color-frisk)_l_c_h/0.92)] group-has-focus-visible/card:filter-[drop-shadow(0_0_6px_oklch(from_var(--color-frisk)_l_c_h/0.32))]" />
                </g>
              </g>
            </g>
          {/if}
        </g>
      </svg>
    {:else}
      <Icon
        name={empty_icon}
        class={is_badge ? "size-7"
        : is_library ? "size-16"
        : "size-36"}
        style={`stroke-width: ${is_badge ? "calc(var(--text-small) * 0.15)" : empty_pen_width}`} />
    {/if}
    {#if is_filled_slot}
      <CardHover {type} {entity} {signature_color} actions={[{ label: "Profile", icon: "user", handler: () => app.toggle_profile(true, entity, type) }]} />
    {:else if is_message && !is_empty && !disabled && !preview && actions.length > 0}
      <CardHover {type} {entity} {signature_color} {actions} />
    {/if}
  </div>

  <div
    class={[
      "pointer-events-none absolute right-0 bottom-0 left-0 z-10 flex h-auto flex-col items-center justify-end overflow-hidden rounded-b-[inherit] text-center transition-opacity duration-standard ease-in-out motion-reduce:transition-none",
      !(has_brackets || incoming_only) && "bg-linear-to-t from-black/75 via-black/55 via-45% to-transparent",
      app.view === "storymode" && !is_library ?
        "opacity-0 group-hover/card:opacity-100 group-focus-visible/card:opacity-100 group-has-focus-visible/card:opacity-100 [@media(hover:none)]:opacity-100"
      : "opacity-100",
      is_badge ? "min-h-[45%] px-1 pt-2 pb-1.5"
      : is_library ?
        has_brackets || incoming_only ? "max-h-full px-tight pt-8 pb-tight"
        : is_empty ? "min-h-[45%] px-tight pt-4 pb-4"
        : "min-h-[45%] p-tight"
      : is_empty ? "min-h-[45%] px-standard pt-8 pb-8"
      : "min-h-[45%] px-tight pt-8 pb-standard",
    ]}
    style:background={has_brackets || incoming_only ?
      "linear-gradient(to top, oklch(from var(--color-bg-gradient-1) l c h / 0.96) 0%, oklch(from var(--color-bg-gradient-1) l c h / 0.86) calc(100% - 2rem), transparent 100%)"
    : undefined}>
    <div class={["flex w-full flex-col items-center", has_trinity_hover && type === "ai" && "card-hover-ai-scrim"]}>
      {#if !hide_title_for_brackets}
        <svelte:element
          this={is_library || is_badge ? "h5" : "h2"}
          data-card-text
          tabindex={is_heading_action ? 0 : undefined}
          role={is_heading_action ? "button" : undefined}
          aria-label={is_heading_action ? aria_label : undefined}
          onkeydown={is_heading_action ? handle_card_keydown : undefined}
          class={[
            is_heading_action &&
              "pointer-events-auto cursor-pointer outline-none focus-visible:rounded-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
            "w-full text-center wrap-break-word",
            is_badge ? "text-frisk" : "text-(--color-signature,var(--color-frisk))",
            is_badge ? "line-clamp-2" : "line-clamp-3",
            is_library || is_badge ?
              "[text-shadow:0_1px_3px_var(--color-bg-gradient-1),0_2px_6px_var(--color-bg-gradient-1)]"
            : "[text-shadow:0_2px_4px_var(--color-black)]",
            is_empty &&
              "text-frisk opacity-60 transition-opacity duration-standard ease-in-out group-hover/card:opacity-100 group-data-[state=open]/trigger:opacity-100 motion-reduce:transition-none",
          ]}>
          {#if is_empty}{role_label ||
              "Create New"}{:else if has_trinity_hover && is_fractal}{#each name.split("") as character, character_index (character_index)}{@const offset_x =
                Math.round(188 - character_index * 9.5)}<span
                class="card-hover-fractal-character"
                style:--card-hover-character-offset-x={`${offset_x}px`}
                style:--card-hover-character-rotation={`${Math.round((offset_x >= 0 ? 1 : -1) * (110 + (name.length - character_index) * 14))}deg`}
                style:--card-hover-character-delay={`${Math.round((name.length - 1 - character_index) * 16)}ms`}>
                {character}
              </span>{/each}{:else if has_trinity_hover && type === "user"}{#each name.split("") as character, character_index (character_index)}{@const center_index =
                (name.length - 1) / 2}<span
                class="card-hover-user-character"
                style:--card-hover-character-offset-x={`${Math.round((character_index - center_index) * 3.5)}px`}
                style:--card-hover-character-delay={`${Math.round(Math.abs(character_index - center_index) * 22)}ms`}>
                {character}
              </span>{/each}{:else}{name}{/if}
        </svelte:element>
      {/if}

      {#if incoming_only}
        <div
          class="mt-tight flex w-full flex-col items-center gap-1.5 rounded-standard border border-white/10 bg-chalk/80 px-tight py-2 text-center backdrop-blur-mist">
          <span class="type-uppercase-label text-(--color-signature,var(--color-dev))">Unidirectional Relation</span>
          <p class="type-body text-balance text-frisk">
            This connection originates exclusively from <span class="font-bold text-frisk">{name}</span>'s profile. Open their profile to inspect.
          </p>
        </div>
      {:else if has_brackets}
        <div class={[!hide_title_for_brackets && "mt-tight", "w-full overflow-hidden"]}>
          <BracketList
            entries={bracket_items}
            owner={description_owner || entity}
            entities={display_entities}
            compact={true}
            on_select={(ent) => app.open_profile(ent)} />
        </div>
      {:else if show_description}
        <p
          data-card-text
          class={[
            "mt-tight line-clamp-3 max-h-18 type-body wrap-break-word whitespace-normal text-frisk opacity-80 transition-opacity duration-standard ease-in-out [text-shadow:0_1px_3px_oklch(from_var(--color-bg-gradient-1)_l_c_h/0.8)] motion-reduce:transition-none",
            has_trinity_hover && is_fractal && "card-hover-fractal-summary",
            has_trinity_hover && type === "user" && "card-hover-user-summary",
          ]}>
          {#if entity?.summary}
            <MacroText
              text={entity.summary}
              owner={entity}
              entities={display_entities}
              on_select={is_filled_slot ? undefined : (ent) => app.open_profile(ent)} />
          {:else}
            No summary provided.
          {/if}
        </p>
      {/if}
    </div>
  </div>
{/snippet}

{#if is_badge}
  <div
    data-card-root
    class={card_class}
    style:--color-signature={signature_color}
    style:border-width={is_empty ? empty_pen_width : undefined}
    style:view-transition-name={transition_name}
    style:aspect-ratio={is_storymode_fractal ? fractal_storymode_ratio : undefined}
    aria-hidden={preview ? "true" : undefined}>
    {@render card_content()}
  </div>
{:else}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    data-card-root
    class={card_class}
    style:--color-signature={signature_color}
    style:border-width={is_empty ? empty_pen_width : undefined}
    style:view-transition-name={transition_name}
    style:aspect-ratio={is_storymode_fractal ? fractal_storymode_ratio : undefined}
    role={has_nested_interactives ? undefined : "button"}
    tabindex={(disabled && !is_library) || preview || has_nested_interactives ? -1 : 0}
    aria-disabled={disabled ? "true" : undefined}
    aria-hidden={preview ? "true" : undefined}
    aria-label={aria_label}
    onclick={() => !disabled && !preview && handle_select()}
    oncontextmenu={handle_contextmenu}
    onpointerdown={() => !disabled && !preview && is_library && (is_pressing = true)}
    onpointerup={() => (is_pressing = false)}
    onpointermove={track_empty_user ? handle_empty_pointer_move : undefined}
    onpointerleave={track_empty_user ? handle_empty_pointer_leave : () => (is_pressing = false)}
    onkeydown={handle_card_keydown}>
    {@render card_content()}
  </div>
{/if}
