<script module>
  const preloaded_hand_portraits = new Set();

  function preload_hand_portraits(entities) {
    if (typeof Image === "undefined") return;
    for (const entity of entities ?? []) {
      const url = entity?.profile_picture;
      if (!url || preloaded_hand_portraits.has(url)) continue;
      preloaded_hand_portraits.add(url);
      const img = new Image();
      img.src = url;
      img.decode?.().catch(() => {});
    }
  }
</script>

<script>
  /**
   * @file src/ui/organisms/CardHand.svelte
   * Selection fan overlay for the Storyboard stage.
   */
  import { Backdrop, show_tooltip, tooltip } from "@atoms";
  import { create_entity as create_new } from "@data";
  import { fly_card_in, fly_card_out, freeze_card_transitions, motion } from "@media";
  import { app } from "@state";
  import { pick_random, SIGNATURE_COLORS } from "@utils";
  import { tick } from "svelte";
  import { quartOut } from "svelte/easing";
  import { Spring } from "svelte/motion";
  import EntityCard from "./EntityCard.svelte";

  const TITLES = { ai: "Select AI Character", user: "Select User Persona", fractal: "Select Fractal" };

  /**
   * @typedef {Object} Props
   * @property {boolean} [is_open=false]
   * @property {"ai" | "user" | "fractal" | null} [card_hand_type=null]
   */

  /** @type {Props} */
  let { is_open = false, card_hand_type = null } = $props();

  let hovered_index = $state(null);
  /** @type {HTMLElement | null} */
  let dialog_el = $state(null);
  /** @type {Element | null} */
  let previously_focused = null;
  let opened_profile_from_hand = false;

  /** @type {AbortController | null} */
  let flight_controller = null;
  let cursor_x = $state(0);
  let scroll_angle = $state(0);
  const fan_spring = new Spring(0, { stiffness: 0.14, damping: 0.82 });

  const hand_title = $derived((card_hand_type && TITLES[card_hand_type]) || "Select Entity");
  const entity_list = $derived(
    card_hand_type === "ai" || card_hand_type === "user" ? app.characters
    : card_hand_type === "fractal" ? app.fractal_list
    : [],
  );

  const is_fractal_hand = $derived(card_hand_type === "fractal");
  const total_cards = $derived(entity_list.length);
  const total_slots = $derived(total_cards + 1);
  const card_step = $derived(
    is_fractal_hand ? Math.max(3.2, Math.min(5.2, 64 / Math.max(1, total_slots))) : Math.max(2.0, Math.min(3.4, 48 / Math.max(1, total_slots))),
  );
  const action_gap = $derived(card_step * 0.5);
  const max_fan_tilt = $derived(motion.is_reduced ? 0 : Math.min(35, Math.max(8, (total_slots - 4) * 1.4)));
  const target_fan_rotation = $derived(motion.is_reduced ? 0 : -cursor_x * max_fan_tilt + scroll_angle);
  const fan_rotation = $derived(motion.is_reduced ? 0 : fan_spring.current);
  const total_span = $derived((total_slots - 1) * card_step + (total_cards > 0 ? action_gap : 0));
  const create_angle = $derived(-total_span / 2);
  const first_card_angle = $derived(create_angle + card_step + action_gap);

  $effect(() => {
    if (is_open) {
      cursor_x = 0;
      scroll_angle = 0;
      hovered_index = null;
      opened_profile_from_hand = false;
      previously_focused = typeof document !== "undefined" ? document.activeElement : null;
      fan_spring.set(0, { instant: true });
      tick().then(() => {
        if (!is_open || !dialog_el) return;
        if (!dialog_el.contains(document.activeElement)) dialog_el.focus();
      });
    } else {
      hovered_index = null;
      fan_spring.set(0, { instant: true });
      if (!opened_profile_from_hand && previously_focused instanceof HTMLElement && previously_focused.isConnected) {
        previously_focused.focus();
      }
      previously_focused = null;
    }
  });

  $effect(() => {
    if (!is_open || motion.is_reduced) {
      fan_spring.set(0, { instant: true });
      return;
    }
    fan_spring.target = target_fan_rotation;
  });

  $effect(() => {
    preload_hand_portraits(app.characters);
    preload_hand_portraits(app.fractal_list);
  });

  function card_hand_in() {
    if (motion.is_reduced) return { duration: 0 };
    return { duration: 180, easing: quartOut, css: (t) => `opacity: ${t};` };
  }

  function card_hand_out() {
    if (motion.is_reduced) return { duration: 0 };
    return {
      duration: 220,
      css: (t) => {
        const p = 1 - t;
        const ease = 1 - (1 - p) * (1 - p);
        return `transform: translateY(${ease * 160}px); opacity: ${t};`;
      },
    };
  }

  function card_deal_in(_node, { index = 0 } = {}) {
    if (motion.is_reduced) return { duration: 0 };
    return { duration: 240, delay: Math.min((index + 2) * 22, 220), easing: quartOut, css: (t, u) => `transform: translateY(${u * 48}px); opacity: ${t};` };
  }

  function get_unavailable_reason(entity) {
    if (!entity || !card_hand_type) return null;
    if (entity.id != null && app.claimed_entity_ids.has(String(entity.id))) return "This entity is already in an active story";
    if (card_hand_type === "fractal") {
      return app.selected_fractal?.id === entity.id ? "This entity is already selected as Fractal" : null;
    }
    if (app.selected_ai?.id === entity.id) return "This entity is already selected as AI Character";
    if (app.selected_user?.id === entity.id) return "This entity is already selected as User Persona";
    return null;
  }

  function handle_create_new() {
    opened_profile_from_hand = true;
    const type = card_hand_type === "fractal" ? "fractal" : "character";
    const draft = create_new(type, { name: `New ${type === "character" ? "Character" : "Fractal"}`, signature_color: pick_random(SIGNATURE_COLORS) });
    app.open_profile(draft, card_hand_type);
    app.card_hand.open = false;
  }

  function cancel_flight() {
    flight_controller?.abort();
    flight_controller = null;
  }

  function close_hand() {
    cancel_flight();
    app.card_hand.open = false;
  }

  function handle_select(entity) {
    const slot_type = card_hand_type;
    if (!slot_type || get_unavailable_reason(entity) !== null) return;
    hovered_index = null;

    if (motion.is_reduced) {
      app.select_entity(slot_type, entity);
      return;
    }

    const source = /** @type {HTMLElement | null} */ (document.querySelector(`[data-entity-id="${CSS.escape(String(entity.id))}"] [data-card-root]`));
    const target = /** @type {HTMLElement | null} */ (
      document.querySelector(`[data-slot-type="${slot_type}"] [data-card-root]`) || document.querySelector(`[data-slot-type="${slot_type}"]`)
    );
    const existing =
      slot_type === "ai" ? app.selected_ai
      : slot_type === "user" ? app.selected_user
      : app.selected_fractal;
    const source_rect = source?.getBoundingClientRect() ?? null;
    const target_rect = target?.getBoundingClientRect() ?? null;

    // Commit state synchronously before running the decorative card flight.
    app.select_entity(slot_type, entity);

    if (!source || !target || !source_rect || !target_rect) return;
    fly_card_to_slot(slot_type, entity, existing, source, target, source_rect, target_rect);
  }

  function fly_card_to_slot(slot_type, entity, existing, source, target, source_rect, target_rect) {
    cancel_flight();
    const controller = new AbortController();
    flight_controller = controller;

    source.style.transition = "none";
    source.style.opacity = "0";

    /** @type {HTMLElement | null} */
    let old_root = null;
    if (existing && String(existing.id) !== String(entity.id)) {
      old_root = target.matches("[data-card-root]") ? target : target.querySelector("[data-card-root]");
      if (old_root) {
        const out_rect = old_root.getBoundingClientRect();
        fly_card_out(old_root, {
          left: Math.max(0, window.innerWidth / 2 - (out_rect.width * 0.7) / 2),
          top: Math.max(0, window.innerHeight - out_rect.height * 0.72),
          width: out_rect.width * 0.7,
          height: out_rect.height * 0.7,
        });
        old_root.style.transition = "none";
        old_root.style.opacity = "0";
      }
    }

    /** @type {HTMLElement | null} */
    let slot_card = null;
    tick().then(() => {
      if (controller.signal.aborted) return;
      slot_card = /** @type {HTMLElement | null} */ (document.querySelector(`[data-slot-type="${slot_type}"] [data-card-root]`));
      if (slot_card) {
        slot_card.style.transition = "none";
        slot_card.style.opacity = "0";
      }
    });

    const flight = fly_card_in(source, source_rect, target_rect, {
      signal: controller.signal,
      on_land: async () => {
        await tick();
        const landed_card = /** @type {HTMLElement | null} */ (document.querySelector(`[data-slot-type="${slot_type}"] [data-card-root]`));
        if (landed_card) {
          landed_card.style.opacity = "";
          freeze_card_transitions(landed_card);
        }
        if (old_root) {
          old_root.style.opacity = "";
          old_root.style.transition = "";
        }
        if (!motion.is_reduced && landed_card) {
          landed_card.querySelectorAll("[data-card-text]").forEach((node) => {
            node.style.transition = "none";
            node.style.opacity = "0";
            requestAnimationFrame(() => {
              node.style.transition = "opacity 200ms var(--ease-out)";
              node.style.opacity = "";
              setTimeout(() => {
                node.style.transition = "";
              }, 220);
            });
          });
        }
      },
    });

    flight.finally(() => {
      source.style.opacity = "";
      source.style.transition = "";
      if (slot_card) {
        slot_card.style.opacity = "";
        slot_card.style.transition = "";
      }
      if (old_root) {
        old_root.style.opacity = "";
        old_root.style.transition = "";
      }
      if (flight_controller === controller) flight_controller = null;
    });
  }

  function handle_pointer_move(e) {
    if (!is_open || motion.is_reduced || hovered_index !== null) return;
    cursor_x = Math.max(-1, Math.min(1, (e.clientX / (window.innerWidth || 1000)) * 2 - 1));
  }

  function handle_wheel(e) {
    if (!is_open || motion.is_reduced || hovered_index !== null) return;
    const raw = e.deltaY || e.deltaX;
    if (!raw) return;
    const scale =
      e.deltaMode === 1 ? 16
      : e.deltaMode === 2 ? 400
      : 1;
    const step = Math.max(-4, Math.min(4, raw * scale * 0.04));
    scroll_angle = Math.max(-45, Math.min(45, scroll_angle + step));
  }
  function handle_window_keydown(e) {
    if (!is_open) return;
    if (e.key === "Escape") {
      close_hand();
      return;
    }
    if (e.key === "Tab" && dialog_el) {
      const focusables = Array.from(dialog_el.querySelectorAll('[tabindex="0"], button:not([disabled]), [href], input:not([disabled])')).filter(
        (el) => el instanceof HTMLElement && el.getAttribute("tabindex") !== "-1",
      );
      if (focusables.length === 0) return;
      const first = /** @type {HTMLElement} */ (focusables[0]);
      const last = /** @type {HTMLElement} */ (focusables[focusables.length - 1]);
      if (e.shiftKey) {
        if (document.activeElement === first || !dialog_el.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !dialog_el.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    }
  }
</script>

<svelte:window onkeydown={handle_window_keydown} onpointermove={handle_pointer_move} onwheel={handle_wheel} />

{#snippet FanSlot({ index, angle, z_index, entity = undefined, role_label = "", reason = null, lift = -0.3, scale = 1.08, dim_unhovered = true, onclick })}
  {const is_hovered = $derived(hovered_index === index)}
  {const disabled = $derived(reason !== null)}
  <!-- Hit area follows the card's visual surface: the rotated wrapper is pointer-transparent, the card-sized inner div owns hover and the nested EntityCard owns the click. -->
  <div
    role="presentation"
    data-entity-id={entity?.id}
    class={[
      "pointer-events-none absolute bottom-0 left-1/2 h-[calc(var(--spacing-grid-row-unit)*2.8)] origin-[center_calc(100%+calc(var(--spacing-grid-row-unit)*25))]",
      is_fractal_hand ?
        "ml-[calc(-0.25*var(--spacing-fractal-card-width))] w-[calc(var(--spacing-fractal-card-width)*0.5)]"
      : "ml-[calc(-0.425*var(--spacing-grid-column-unit))] w-[calc(var(--spacing-grid-column-unit)*0.85)]",
    ]}
    style:transform="rotate({angle + fan_rotation}deg) translateY(0)"
    style:z-index={is_hovered && !disabled ? total_slots + 10 : z_index}>
    <div
      role="presentation"
      in:card_deal_in|global={{ index }}
      {@attach tooltip(reason)}
      onclick={(e) => {
        if (disabled && reason) show_tooltip(e.currentTarget, reason, { delay: 0 });
      }}
      onmouseenter={() => {
        if (!disabled) hovered_index = index;
      }}
      onmouseleave={() => {
        if (hovered_index === index) hovered_index = null;
      }}
      onfocusin={() => {
        if (!disabled) hovered_index = index;
      }}
      onfocusout={(e) => {
        if (hovered_index === index && !e.currentTarget.contains(e.relatedTarget)) hovered_index = null;
      }}
      class={[
        "pointer-events-auto relative z-10 rounded-tight transition-[transform,filter,opacity] duration-standard ease-in-out will-change-transform motion-reduce:transition-none",
        is_fractal_hand ?
          "h-[calc(var(--spacing-fractal-card-height)*0.5)] w-[calc(var(--spacing-fractal-card-width)*0.5)]"
        : "h-[calc(var(--spacing-character-card-height)*0.5)] w-[calc(var(--spacing-character-card-width)*0.5)]",
        disabled && "opacity-85 grayscale-[0.6]",
        dim_unhovered && hovered_index !== null && !is_hovered && !disabled && "blur-[1px] brightness-[0.35] grayscale-[0.4]",
      ]}
      style:transform={is_hovered && !disabled && !motion.is_reduced ?
        `rotate(${-(angle + fan_rotation)}deg) translateY(calc(var(--spacing-grid-row-unit) * ${lift})) scale(${scale})`
      : "none"}>
      <EntityCard variant="library" {entity} type={card_hand_type ?? undefined} {role_label} {disabled} unavailable_reason={reason} {onclick} />
    </div>
  </div>
{/snippet}

{#if is_open}
  <Backdrop onclick={close_hand} layer="cardhand">
    <div
      bind:this={dialog_el}
      in:card_hand_in
      out:card_hand_out|global
      class="pointer-events-none fixed right-0 bottom-0 left-0 isolate z-overlay flex h-dvh w-screen flex-col items-center justify-end pb-[calc(var(--spacing-grid-row-unit)*0.6)] outline-none"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      aria-labelledby="hand-title">
      <h2 id="hand-title" class="pointer-events-none z-0 -mb-standard text-center text-frozen text-shadow-(--shadow-standard)">
        {hand_title}
      </h2>

      <div
        role="presentation"
        class="pointer-events-auto relative z-10 h-[calc(var(--spacing-grid-row-unit)*3.5)] w-full max-w-(--grid-width-max) origin-bottom pb-[calc(var(--spacing-grid-row-unit)*0.2)]"
        onclick={(e) => e.stopPropagation()}>
        {@render FanSlot({ index: -1, angle: create_angle, z_index: 2, role_label: "Create New", onclick: handle_create_new })}

        {#each entity_list as entity, index (entity.id)}
          {@render FanSlot({
            index,
            angle: first_card_angle + index * card_step,
            z_index: index + 3,
            entity,
            reason: get_unavailable_reason(entity),
            lift: -0.35,
            scale: 1.08,
            dim_unhovered: true,
            onclick: () => handle_select(entity),
          })}
        {/each}
      </div>
    </div>
  </Backdrop>
{/if}
