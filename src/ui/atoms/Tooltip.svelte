<script module>
  /**
   * @file src/ui/atoms/Tooltip.svelte
   * Global Tooltip & Preview Portal System powered by bits-ui Tooltip and Svelte 5.
   */
  const tooltip_state = $state({
    text: /** @type {string | null} */ (null),
    preview: /** @type {any} */ (null),
    side: /** @type {"top" | "bottom" | "left" | "right"} */ ("top"),
    target: /** @type {HTMLElement | null} */ (null),
    active: false,
    x: 0,
    y: 0,
    has_cursor: false,
  });

  /** @type {number | null} */
  let timer = null;
  /** @type {number | null} */
  let hide_timer = null;

  function clear_tooltip_timers() {
    if (timer) {
      window.clearTimeout(timer);
      timer = null;
    }
    if (hide_timer) {
      window.clearTimeout(hide_timer);
      hide_timer = null;
    }
  }

  function reset_tooltip_state() {
    tooltip_state.active = false;
    tooltip_state.text = null;
    tooltip_state.preview = null;
    tooltip_state.side = "top";
    tooltip_state.target = null;
  }

  function show_tooltip(target, text, options = null) {
    const resolved_preview = options?.preview ?? null;
    if (!text && !resolved_preview) return;

    const side = options?.placement || options?.side || "top";
    const delay = typeof options?.delay === "number" ? options.delay : 650;

    const commit = () => {
      clear_tooltip_timers();
      tooltip_state.text = text || null;
      tooltip_state.preview = resolved_preview;
      tooltip_state.side = side;
      tooltip_state.target = target;
      tooltip_state.active = true;
    };

    clear_tooltip_timers();
    if (delay <= 0) {
      commit();
    } else {
      tooltip_state.active = false;
      timer = window.setTimeout(commit, delay);
    }
  }

  export function hide_tooltip() {
    clear_tooltip_timers();
    hide_timer = window.setTimeout(() => {
      hide_timer = null;
      reset_tooltip_state();
    }, 0);
  }

  function restore_title(node) {
    if ("tooltipTitle" in node.dataset) {
      node.setAttribute("title", node.dataset.tooltipTitle || "");
      delete node.dataset.tooltipTitle;
    }
  }

  /**
   * Svelte Action: use:tooltip
   * @param {HTMLElement} node
   * @param {string | { text?: string, preview?: any, delay?: number, placement?: "top" | "bottom" | "left" | "right", side?: "top" | "bottom" | "left" | "right" } | null} param
   */
  export function tooltip(node, param) {
    const resolve_payload = (input) => {
      const is_obj = input && typeof input === "object";
      const resolved_text = is_obj ? input?.text : input;
      const resolved_preview = is_obj ? (input?.preview ?? null) : null;
      const active_text = resolved_text || node.getAttribute("aria-label") || node.dataset.tooltipTitle || node.getAttribute("title") || null;
      const side = is_obj ? input?.placement || input?.side || "top" : "top";
      return { active_text, resolved_preview, delay: is_obj ? input?.delay : undefined, side };
    };

    const handle_move = (e) => {
      if (!e.clientX && !e.clientY) return;
      tooltip_state.x = e.clientX;
      tooltip_state.y = e.clientY;
      tooltip_state.has_cursor = true;
    };

    const handle_enter = (e) => {
      if (e instanceof MouseEvent && e.type === "mouseover" && node.contains(/** @type {Node} */ (e.relatedTarget))) return;

      const payload = resolve_payload(param);

      if (e instanceof MouseEvent && (e.clientX || e.clientY)) {
        tooltip_state.x = e.clientX;
        tooltip_state.y = e.clientY;
        tooltip_state.has_cursor = true;
      } else {
        tooltip_state.has_cursor = false;
      }

      if (payload.active_text || payload.resolved_preview) {
        if (node.hasAttribute("title")) {
          node.dataset.tooltipTitle = node.getAttribute("title") || "";
          node.removeAttribute("title");
        }
        show_tooltip(node, payload.active_text, { preview: payload.resolved_preview, delay: payload.delay, side: payload.side });
      }
    };

    const handle_leave = (e) => {
      if (e instanceof MouseEvent && e.type === "mouseout" && node.contains(/** @type {Node} */ (e.relatedTarget))) return;
      restore_title(node);
      if (tooltip_state.target === node || timer) hide_tooltip();
    };

    node.addEventListener("mouseover", handle_enter);
    node.addEventListener("pointermove", handle_move);
    node.addEventListener("mouseout", handle_leave);
    node.addEventListener("focusin", handle_enter);
    node.addEventListener("focusout", handle_leave);

    return {
      update(new_param) {
        param = new_param;
        if (tooltip_state.target === node && tooltip_state.active) {
          const payload = resolve_payload(param);
          if (!payload.active_text && !payload.resolved_preview) {
            hide_tooltip();
            return;
          }
          tooltip_state.text = payload.active_text;
          tooltip_state.preview = payload.resolved_preview;
          tooltip_state.side = payload.side;
        }
      },
      destroy() {
        node.removeEventListener("mouseover", handle_enter);
        node.removeEventListener("pointermove", handle_move);
        node.removeEventListener("mouseout", handle_leave);
        node.removeEventListener("focusin", handle_enter);
        node.removeEventListener("focusout", handle_leave);
        restore_title(node);
        if (tooltip_state.target === node) {
          hide_tooltip();
        }
      },
    };
  }
</script>

<script>
  import { motion } from "@media";
  import { Tooltip } from "bits-ui";
  import { quartOut } from "svelte/easing";
  import { scale } from "svelte/transition";

  let { preview_content = null } = $props();

  let display_snapshot = $state({
    text: /** @type {string | null} */ (null),
    preview: /** @type {any} */ (null),
    side: /** @type {"top" | "bottom" | "left" | "right"} */ ("top"),
  });

  $effect(() => {
    if (tooltip_state.active) {
      display_snapshot = { text: tooltip_state.text, preview: tooltip_state.preview, side: tooltip_state.side };
    }
  });

  const virtual_anchor = {
    getBoundingClientRect: () => ({
      x: tooltip_state.x,
      y: tooltip_state.y,
      left: tooltip_state.x,
      top: tooltip_state.y,
      right: tooltip_state.x,
      bottom: tooltip_state.y,
      width: 0,
      height: 0,
      toJSON() {
        return this;
      },
    }),
  };

  const active_anchor = $derived(tooltip_state.has_cursor ? virtual_anchor : tooltip_state.target);
</script>

<Tooltip.Provider delayDuration={0}>
  <Tooltip.Root open={tooltip_state.active}>
    <Tooltip.Portal>
      {#if tooltip_state.target && (display_snapshot.text || (display_snapshot.preview && preview_content))}
        <Tooltip.Content
          customAnchor={active_anchor}
          updatePositionStrategy="always"
          side={display_snapshot.side}
          sideOffset={20}
          align="center"
          avoidCollisions={true}
          collisionPadding={16}
          strategy="fixed"
          forceMount>
          {#snippet child({ wrapperProps, props, open })}
            {#if open}
              <div {...wrapperProps} class={[wrapperProps?.class || "", "pointer-events-none"]} style:z-index="var(--z-index-tooltip)">
                <div
                  {...props}
                  class={[
                    props.class,
                    "group pointer-events-none relative flex origin-(--transform-origin) flex-col items-center opacity-100 drop-shadow-standard transition-opacity duration-fast ease-out",
                  ]}
                  in:scale={{ duration: motion.is_reduced ? 0 : 280, easing: quartOut, start: 0.94, opacity: 0 }}
                  out:scale={{ duration: motion.is_reduced ? 0 : 160, easing: quartOut, start: 0.96, opacity: 0 }}>
                  {#if display_snapshot.preview && preview_content}
                    <div data-tooltip-preview>
                      {@render preview_content({ preview: display_snapshot.preview })}
                    </div>
                  {:else}
                    <div
                      class="absolute left-1/2 z-0 size-0 -translate-x-1/2 group-data-[side=bottom]:-top-2 group-data-[side=bottom]:border-x-8 group-data-[side=bottom]:border-b-8 group-data-[side=bottom]:border-x-transparent group-data-[side=bottom]:border-b-gunmetal group-data-[side=top]:-bottom-2 group-data-[side=top]:border-x-8 group-data-[side=top]:border-t-8 group-data-[side=top]:border-x-transparent group-data-[side=top]:border-t-gunmetal">
                      <div
                        class="absolute left-1/2 size-0 -translate-x-1/2 group-data-[side=bottom]:top-px group-data-[side=bottom]:border-x-8 group-data-[side=bottom]:border-b-8 group-data-[side=bottom]:border-x-transparent group-data-[side=bottom]:border-b-chalk group-data-[side=top]:bottom-px group-data-[side=top]:border-x-8 group-data-[side=top]:border-t-8 group-data-[side=top]:border-x-transparent group-data-[side=top]:border-t-chalk">
                      </div>
                    </div>

                    <div
                      class="isolate w-max max-w-72 transform-gpu rounded-sharp border border-gunmetal bg-chalk/90 px-2.5 py-1 text-center type-interact text-balance whitespace-pre-line text-frisk shadow-standard backdrop-blur-haze backface-hidden">
                      {display_snapshot.text}
                    </div>
                  {/if}
                </div>
              </div>
            {/if}
          {/snippet}
        </Tooltip.Content>
      {/if}
    </Tooltip.Portal>
  </Tooltip.Root>
</Tooltip.Provider>
