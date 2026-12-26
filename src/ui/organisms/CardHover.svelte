<script module>
  const EYE_PATH = "M3 12C6.5 8.5 9.2 6.5 12 6.5C14.8 6.5 17.5 8.5 21 12C17.5 15.5 14.8 17.5 12 17.5C9.2 17.5 6.5 15.5 3 12Z";
  const PUPIL_PATH = "M9.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0";
  const IRIS_HEXAGON_PATH = "M12 9L14.6 10.5V13.5L12 15L9.4 13.5V10.5Z";
  const TEARDROP_PATH = "M12 3C15.5 6.5 17.5 9.2 17.5 12C17.5 14.8 15.5 17.5 12 21C8.5 17.5 6.5 14.8 6.5 12C6.5 9.2 8.5 6.5 12 3Z";
  const FRACTAL_SPIRAL_EXTENDED = "M12 21.4C7.5 20.5 6.5 15.6 6.5 12A4.5 4.5 0 0 1 15.5 12A3 3 0 0 1 9.5 12A1.75 1.75 0 0 1 13 12";
  const FRACTAL_ARC_OUTWARD =
    "M -49.6 12 A 51.25 51.25 0 0 1 52.9 12 A 34.17 34.17 0 0 1 -15.44 12 A 22.78 22.78 0 0 1 30.12 12 A 15.19 15.19 0 0 1 -0.26 12 A 10.13 10.13 0 0 1 20 12 A 6.75 6.75 0 0 1 6.5 12";
  const HERO_HEXAGON_POINTS = "210,160 253,185 253,235 210,260 167,235 167,185";

  /**
   * Generates a non-self-intersecting logarithmic spiral ribbon clip-path centered at 50% 50%.
   * Output uses percentages so the spiral scales proportionally inside any diagonal-covering square frame.
   */
  function build_spiral_arm_clip(start_degrees, turns, minimum_radius_percent, maximum_radius_percent, half_width = 0.34, steps = 54) {
    const outer_points = [];
    const inner_points = [];
    const start_radians = (start_degrees * Math.PI) / 180;
    const span_radians = turns * Math.PI * 2;
    const radius_ratio = maximum_radius_percent / minimum_radius_percent;

    for (let step_index = 0; step_index <= steps; step_index++) {
      const progress = step_index / steps;
      const angle = start_radians - progress * span_radians;
      const base_radius = minimum_radius_percent * Math.pow(radius_ratio, progress);
      const taper = Math.sin(Math.min(1, progress * 5) * (Math.PI / 2)) * Math.sin(Math.min(1, (1 - progress) * 5) * (Math.PI / 2));
      const width_factor = half_width * (0.28 + 0.72 * taper);
      const outer_radius = base_radius * (1 + width_factor);
      const inner_radius = Math.max(0.8, base_radius * (1 - width_factor));
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      outer_points.push(`${(50 + cosine * outer_radius).toFixed(2)}% ${(50 + sine * outer_radius).toFixed(2)}%`);
      inner_points.push(`${(50 + cosine * inner_radius).toFixed(2)}% ${(50 + sine * inner_radius).toFixed(2)}%`);
    }
    inner_points.reverse();
    return `polygon(${outer_points.concat(inner_points).join(", ")})`;
  }

  /**
   * Generates a horizontal eye-lens (Vesica Piscis) polygon clip-path centered at 50% 50%.
   * Output uses percentages so the lens scales proportionally inside any diagonal-covering square frame.
   */
  function build_vesica_horizontal_clip(radius_percent, steps = 18) {
    const points = [];
    const half_height = radius_percent * 0.62;
    const add_point = (offset_x, offset_y) => points.push(`${(50 + offset_x).toFixed(2)}% ${(50 + offset_y).toFixed(2)}%`);
    for (let step_index = 0; step_index <= steps; step_index++) {
      const normalized = -1 + (2 * step_index) / steps;
      add_point(normalized * radius_percent, -half_height * Math.cos((normalized * Math.PI) / 2));
    }
    for (let step_index = steps - 1; step_index >= 1; step_index--) {
      const normalized = -1 + (2 * step_index) / steps;
      add_point(normalized * radius_percent, half_height * Math.cos((normalized * Math.PI) / 2));
    }
    return `polygon(${points.join(", ")})`;
  }

  const SPIRAL_CLIP_OUTER = build_spiral_arm_clip(180, 1.15, 5.38, 50, 0.36);
  const SPIRAL_CLIP_MIDDLE = build_spiral_arm_clip(0, 1.12, 4.62, 47.69, 0.32);
  const SPIRAL_CLIP_INNER = build_spiral_arm_clip(90, 0.96, 3.85, 32.31, 0.35);

  const VESICA_CLIP_OUTER = build_vesica_horizontal_clip(43.16);
  const VESICA_CLIP_MIDDLE = build_vesica_horizontal_clip(30.77);
  const VESICA_CLIP_INNER = build_vesica_horizontal_clip(19.23);

  const AI_OUTER_NOTCHES = Array.from({ length: 24 }, (_, notch_index) => ({
    angle: notch_index * 15,
    start_y: notch_index % 2 === 0 ? 58 : 62,
    end_y: 66,
    stroke_width: notch_index % 2 === 0 ? 1.3 : 0.8,
  }));

  const AI_INNER_NOTCHES = Array.from({ length: 12 }, (_, notch_index) => ({ angle: notch_index * 30, start_y: 112, end_y: 118, stroke_width: 1.15 }));

  const AI_BEAM_ANGLES = [0, 60, 120, 180, 240, 300];
</script>

<script>
  /**
   * @file src/ui/organisms/CardHover.svelte
   * Final Trinity hover stage for filled Storyboard slots (internal to EntityCard).
   * ai = stepped hexagon-lens optics, fractal = logarithmic nautilus spirals + outward icon arc,
   * user = vesica eye-lenses + pointer-tracked pupil.
   * Decorative layers and the HUD wrapper stay pointer-events-none so card pickup clicks
   * pass through, while HUD buttons re-enable hit-testing and stop propagation.
   */
  import { onDestroy } from "svelte";
  import { Button, Icon } from "@atoms";
  import { app } from "@state";
  import { motion } from "@media";

  /**
   * @typedef {Object} Props
   * @property {"ai" | "user" | "fractal"} type
   * @property {any} entity
   * @property {string} [signature_color]
   * @property {Array<{ label: string, icon?: string, disabled?: boolean, handler?: () => void }>} [actions]
   */

  /** @type {Props} */
  let { type, entity, signature_color = "var(--color-gunmetal)", actions = [] } = $props();

  const component_id = $props.id();
  let warmed = $state(false);
  const is_reduced = $derived(motion.is_reduced);
  const tracking = $derived(type === "user" && !is_reduced);
  const portrait_url = $derived(entity?.profile_picture || "");
  const layer_background = $derived(portrait_url ? `url("${portrait_url}")` : `linear-gradient(135deg, ${signature_color}, var(--color-black))`);

  const highlight_color = $derived(
    type === "ai" ?
      "color-mix(in oklch, var(--color-signature) 62%, var(--color-frisk))"
    : "color-mix(in oklch, var(--color-signature) 60%, var(--color-frisk))",
  );
  const soft_highlight_color = $derived(
    type === "user" ?
      "color-mix(in oklch, var(--color-signature) 76%, var(--color-frisk))"
    : "color-mix(in oklch, var(--color-signature) 78%, var(--color-frisk))",
  );

  const abyss_background = $derived(
    type === "fractal" ?
      "radial-gradient(circle at 50% 50%, oklch(from var(--color-black) l c h / 0.36) 0%, color-mix(in oklch, var(--color-signature) 14%, oklch(from var(--color-black) l c h / 0.52)) 48%, oklch(from var(--color-black) l c h / 0.84) 100%)"
    : type === "user" ?
      "radial-gradient(circle at 50% 50%, oklch(from var(--color-black) l c h / 0.34) 0%, color-mix(in oklch, var(--color-signature) 12%, oklch(from var(--color-black) l c h / 0.46)) 48%, oklch(from var(--color-black) l c h / 0.80) 100%)"
    : "radial-gradient(circle at 50% 50%, oklch(from var(--color-black) l c h / 0.36) 0%, color-mix(in oklch, var(--color-signature) 12%, oklch(from var(--color-black) l c h / 0.48)) 48%, oklch(from var(--color-black) l c h / 0.80) 100%)",
  );

  const abyss_blur = $derived(type === "fractal" ? "blur(calc(var(--card-hover-glass-blur) * 0.16))" : "blur(calc(var(--card-hover-glass-blur) * 0.14))");

  const wing_first = $derived(actions.slice(0, Math.max(1, Math.ceil(actions.length / 2))));
  const wing_second = $derived(actions.slice(Math.max(1, Math.ceil(actions.length / 2))));

  let animation_frame_id = 0;
  let pending_pointer = null;

  const PLAY =
    "group-hover/card:[animation-play-state:running] group-focus-visible/card:[animation-play-state:running] group-has-focus-visible/card:[animation-play-state:running]";
  const PAUSED = "[animation-play-state:paused]";

  function handle_pointer_move(event) {
    pending_pointer = { client_x: event.clientX, client_y: event.clientY, element: event.currentTarget };
    if (animation_frame_id) return;
    animation_frame_id = requestAnimationFrame(() => {
      animation_frame_id = 0;
      const point = pending_pointer;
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

  function handle_pointer_leave(event) {
    pending_pointer = null;
    event.currentTarget.style.setProperty("--card-hover-pupil-x", "0px");
    event.currentTarget.style.setProperty("--card-hover-pupil-y", "0px");
  }

  onDestroy(() => {
    if (animation_frame_id) cancelAnimationFrame(animation_frame_id);
  });
</script>

{#snippet action_pill(action)}
  <span
    class="pointer-events-auto flex w-full items-center rounded-tight border border-signature/55 bg-[oklch(from_var(--color-chalk)_l_c_h/0.72)] shadow-standard backdrop-blur-haze transition duration-fast ease-out hover:border-signature hover:bg-[color-mix(in_oklch,var(--color-signature)_38%,oklch(from_var(--color-chalk)_l_c_h/0.94))] hover:shadow-[0_0_14px_color-mix(in_oklch,var(--color-signature)_36%,transparent)] active:scale-sink motion-reduce:transition-none">
    <Button
      variant="invisible"
      size="small"
      class="touch-target-coarse flex w-full items-center justify-between gap-tight px-2 py-1.5 text-left text-frisk"
      aria-label={action.label}
      disabled={action.disabled}
      onclick={(event) => {
        event.stopPropagation();
        action.handler?.();
      }}>
      <span class="flex min-w-0 items-center gap-tight">
        <Icon name={action.icon ?? "user"} class="size-3.5 shrink-0" />
        <span class="truncate">{action.label}</span>
      </span>
      <Icon name="chevron_right" class="size-3.5 shrink-0 opacity-60" />
    </Button>
  </span>
{/snippet}

{#if !app.transitioning_profile}
  <div
    data-card-hover
    role="presentation"
    class="@container-size pointer-events-auto absolute inset-0 overflow-hidden"
    style:--color-signature={signature_color}
    style:--card-hover-rest-opacity="0.50"
    style:--card-hover-active-opacity="0.75"
    style:--card-hover-glass-blur="18px"
    style:--card-hover-highlight={highlight_color}
    style:--card-hover-soft-highlight={soft_highlight_color}
    style:--card-hover-fractal-twist="2"
    style:--card-hover-fractal-spiral-gain="1.25"
    style:--card-hover-ai-line-gain="1"
    style:--card-hover-user-twist="1.5"
    style:--card-hover-user-pulse-gain="1"
    style:--card-hover-user-ring-gain="1"
    onmouseenter={() => (warmed = true)}
    onfocusin={(event) => {
      if (event.target instanceof Element && event.target.matches(":focus-visible")) warmed = true;
    }}
    onpointermove={tracking ? handle_pointer_move : undefined}
    onpointerleave={tracking ? handle_pointer_leave : undefined}>
    <!-- 100% pure portrait at rest; abyss dims smoothly only on hover/focus -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 z-10 opacity-0 transition-[opacity,backdrop-filter] duration-standard ease-out group-hover/card:opacity-(--card-hover-active-opacity) group-focus-visible/card:opacity-(--card-hover-active-opacity) group-has-focus-visible/card:opacity-(--card-hover-active-opacity) motion-reduce:transition-none [@media(hover:none)]:opacity-0"
      style:background={abyss_background}
      style:backdrop-filter={abyss_blur}>
    </div>

    {#if is_reduced}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 420"
        class="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square w-[84cqmin] -translate-x-1/2 -translate-y-1/2 opacity-0 transition-opacity duration-fast ease-out group-hover/card:opacity-90 group-focus-visible/card:opacity-90 group-has-focus-visible/card:opacity-90 motion-reduce:transition-none">
        {#if type === "ai"}
          <polygon
            points={HERO_HEXAGON_POINTS}
            fill="oklch(from var(--color-chalk) l c h / calc(var(--card-hover-active-opacity) * 0.68))"
            stroke="var(--card-hover-highlight)"
            stroke-width="1.3"
            stroke-linejoin="round" />
          <g transform="translate(210 210) scale(4.2) translate(-12 -12)">
            <path d={EYE_PATH} fill="none" stroke="var(--card-hover-highlight)" stroke-width="1.3" stroke-linejoin="round" />
            <path d={IRIS_HEXAGON_PATH} fill="var(--card-hover-highlight)" stroke="none" />
            <circle cx="12" cy="12" r="0.6" fill="var(--color-black)" />
          </g>
        {:else if type === "user"}
          <circle
            cx="210"
            cy="210"
            r="46"
            fill="oklch(from var(--color-chalk) l c h / calc(var(--card-hover-active-opacity) * 0.64))"
            stroke="var(--card-hover-highlight)"
            stroke-width="1.3" />
          <g transform="translate(210 210) scale(4.2) translate(-12 -12)">
            <path d={EYE_PATH} fill="none" stroke="var(--card-hover-highlight)" stroke-width="1.3" stroke-linejoin="round" />
            <path d={PUPIL_PATH} fill="var(--card-hover-highlight)" stroke="none" />
          </g>
        {:else}
          <circle
            cx="210"
            cy="210"
            r="46"
            fill="oklch(from var(--color-chalk) l c h / calc(var(--card-hover-active-opacity) * 0.68))"
            stroke="var(--card-hover-highlight)"
            stroke-width="1.3" />
          <g transform="translate(210 210) scale(4.3) translate(-12 -12)">
            <path d={TEARDROP_PATH} fill="color-mix(in oklch, var(--color-signature) 18%, oklch(from var(--color-black) l c h / 0.44))" />
            <path d={FRACTAL_SPIRAL_EXTENDED} fill="none" stroke="var(--card-hover-highlight)" stroke-width="1.3" stroke-linejoin="round" />
            <path d={TEARDROP_PATH} fill="none" stroke="var(--card-hover-highlight)" stroke-width="1.3" stroke-linejoin="round" />
          </g>
        {/if}
      </svg>
    {:else if warmed}
      {#if type === "ai"}
        <!-- AI Character: Stepped Hexagon-Lens & Process Scanning -->
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-1/2 left-1/2 z-0 aspect-square w-[105cqmax] -translate-x-1/2 -translate-y-1/2 [@media(hover:none)]:hidden">
          <div
            data-card-hover-hexagon-layer="1"
            class="absolute inset-0 animate-[card-hover-hexagon-clockwise-twelve_22s_var(--ease-mech)_infinite] bg-cover bg-center opacity-0 [clip-path:polygon(50%_3%,90.7%_26.5%,90.7%_73.5%,50%_97%,9.3%_73.5%,9.3%_26.5%)] [transition:scale_480ms_var(--ease-mech),opacity_360ms_var(--ease-out),filter_340ms_var(--ease-out)] group-hover/card:scale-[1.04] group-hover/card:opacity-[0.96] group-hover/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.34))_contrast(1.12)] group-focus-visible/card:scale-[1.04] group-focus-visible/card:opacity-[0.96] group-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.34))_contrast(1.12)] group-has-focus-visible/card:scale-[1.04] group-has-focus-visible/card:opacity-[0.96] group-has-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.34))_contrast(1.12)] {PAUSED} {PLAY}"
            style:background-image={layer_background}>
          </div>
          <div
            data-card-hover-hexagon-layer="2"
            class="absolute inset-0 animate-[card-hover-hexagon-counterclockwise-twelve_22s_var(--ease-mech)_infinite] bg-cover bg-center opacity-0 [clip-path:polygon(50%_17%,78.6%_33.5%,78.6%_66.5%,50%_83%,21.4%_66.5%,21.4%_33.5%)] [transition:scale_480ms_var(--ease-mech)_55ms,opacity_360ms_var(--ease-out)_55ms,filter_340ms_var(--ease-out)_55ms] group-hover/card:scale-[1.01] group-hover/card:opacity-[0.98] group-hover/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.42))_contrast(1.16)] group-focus-visible/card:scale-[1.01] group-focus-visible/card:opacity-[0.98] group-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.42))_contrast(1.16)] group-has-focus-visible/card:scale-[1.01] group-has-focus-visible/card:opacity-[0.98] group-has-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.42))_contrast(1.16)] {PAUSED} {PLAY}"
            style:background-image={layer_background}>
          </div>
          <div
            data-card-hover-hexagon-layer="3"
            class="absolute inset-0 animate-[card-hover-hexagon-clockwise-six_22s_var(--ease-mech)_infinite] bg-cover bg-center opacity-0 [clip-path:polygon(50%_31%,66.5%_40.5%,66.5%_59.5%,50%_69%,33.5%_59.5%,33.5%_40.5%)] [transition:scale_480ms_var(--ease-mech)_110ms,opacity_360ms_var(--ease-out)_110ms,filter_340ms_var(--ease-out)_110ms] group-hover/card:scale-[0.96] group-hover/card:opacity-100 group-hover/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.5))_contrast(1.2)] group-focus-visible/card:scale-[0.96] group-focus-visible/card:opacity-100 group-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.5))_contrast(1.2)] group-has-focus-visible/card:scale-[0.96] group-has-focus-visible/card:opacity-100 group-has-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.5))_contrast(1.2)] {PAUSED} {PLAY}"
            style:background-image={layer_background}>
          </div>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 420 420"
          class="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square w-[110cqmax] -translate-x-1/2 -translate-y-1/2 overflow-visible [@media(hover:none)]:hidden">
          <g
            data-card-hover-tick-outer
            fill="none"
            stroke="var(--color-signature)"
            class="origin-[210px_210px] animate-[card-hover-hexagon-clockwise-twelve_22s_var(--ease-mech)_infinite] opacity-0 transition-opacity duration-420 ease-out group-hover/card:opacity-[clamp(0,calc(0.46*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-ai-line-gain)),0.85)] group-focus-visible/card:opacity-[clamp(0,calc(0.46*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-ai-line-gain)),0.85)] group-has-focus-visible/card:opacity-[clamp(0,calc(0.46*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-ai-line-gain)),0.85)] {PAUSED} {PLAY}">
            <circle cx="210" cy="210" r="144" stroke-width="0.75" stroke-dasharray="28 10 3 10" opacity="0.75" />
            {#each AI_OUTER_NOTCHES as notch (notch.angle)}
              <line x1="210" y1={notch.start_y} x2="210" y2={notch.end_y} transform={`rotate(${notch.angle} 210 210)`} stroke-width={notch.stroke_width} />
            {/each}
          </g>
          <g
            data-card-hover-tick-inner
            fill="none"
            stroke="var(--card-hover-soft-highlight)"
            class="origin-[210px_210px] animate-[card-hover-hexagon-counterclockwise-twelve_22s_var(--ease-mech)_infinite] opacity-0 transition-opacity duration-420 ease-out group-hover/card:opacity-[clamp(0,calc(0.42*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-ai-line-gain)),0.85)] group-focus-visible/card:opacity-[clamp(0,calc(0.42*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-ai-line-gain)),0.85)] group-has-focus-visible/card:opacity-[clamp(0,calc(0.42*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-ai-line-gain)),0.85)] {PAUSED} {PLAY}">
            <circle cx="210" cy="210" r="95" stroke-width="0.8" stroke-dasharray="20 8" opacity="0.65" />
            {#each AI_INNER_NOTCHES as notch (notch.angle)}
              <line x1="210" y1={notch.start_y} x2="210" y2={notch.end_y} transform={`rotate(${notch.angle} 210 210)`} stroke-width={notch.stroke_width} />
            {/each}
          </g>
          {#each AI_BEAM_ANGLES as degrees, beam_index (degrees)}
            <g transform={`rotate(${degrees} 210 210)`}>
              <path
                d="M 210 14 L 210 148"
                pathLength="100"
                fill="none"
                stroke="var(--color-signature)"
                stroke-width="1"
                stroke-linecap="round"
                class="opacity-0 [stroke-dasharray:100] [stroke-dashoffset:100] [transition:stroke-dashoffset_440ms_var(--ease-mech)_0ms,opacity_280ms_var(--ease-out)_0ms] group-hover/card:opacity-[clamp(0,calc(0.32*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-ai-line-gain)),0.78)] group-hover/card:[stroke-dashoffset:0] group-hover/card:[transition:stroke-dashoffset_680ms_var(--ease-mech)_40ms,opacity_420ms_var(--ease-out)_60ms] group-focus-visible/card:opacity-[clamp(0,calc(0.32*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-ai-line-gain)),0.78)] group-focus-visible/card:[stroke-dashoffset:0] group-focus-visible/card:[transition:stroke-dashoffset_680ms_var(--ease-mech)_40ms,opacity_420ms_var(--ease-out)_60ms] group-has-focus-visible/card:opacity-[clamp(0,calc(0.32*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-ai-line-gain)),0.78)] group-has-focus-visible/card:[stroke-dashoffset:0] group-has-focus-visible/card:[transition:stroke-dashoffset_680ms_var(--ease-mech)_40ms,opacity_420ms_var(--ease-out)_60ms]" />
              <path
                d="M 210 14 L 210 148"
                pathLength="100"
                fill="none"
                stroke="var(--card-hover-highlight)"
                stroke-width="1.5"
                stroke-linecap="round"
                class={[
                  "opacity-0 filter-[drop-shadow(0_0_6px_color-mix(in_oklch,var(--color-signature)_72%,transparent))] [stroke-dasharray:22_120] [stroke-dashoffset:100] group-hover/card:animate-[card-hover-aperture-lock_640ms_var(--ease-mech)_forwards] group-focus-visible/card:animate-[card-hover-aperture-lock_640ms_var(--ease-mech)_forwards] group-has-focus-visible/card:animate-[card-hover-aperture-lock_640ms_var(--ease-mech)_forwards]",
                  beam_index % 2 === 1 && "[animation-delay:70ms]",
                ]} />
            </g>
          {/each}
          <g
            class="origin-[210px_210px] scale-[0.76] opacity-0 [transition:opacity_280ms_var(--ease-out)_0ms,scale_420ms_var(--ease-mech)_0ms] group-hover/card:scale-100 group-hover/card:opacity-100 group-hover/card:[transition:opacity_380ms_var(--ease-out)_110ms,scale_520ms_var(--ease-mech)_90ms] group-focus-visible/card:scale-100 group-focus-visible/card:opacity-100 group-focus-visible/card:[transition:opacity_380ms_var(--ease-out)_110ms,scale_520ms_var(--ease-mech)_90ms] group-has-focus-visible/card:scale-100 group-has-focus-visible/card:opacity-100 group-has-focus-visible/card:[transition:opacity_380ms_var(--ease-out)_110ms,scale_520ms_var(--ease-mech)_90ms]">
            <polygon
              points={HERO_HEXAGON_POINTS}
              stroke-width="1.15"
              class="fill-[oklch(from_var(--color-chalk)_l_c_h/calc(var(--card-hover-active-opacity)*0.68))] stroke-[color-mix(in_oklch,var(--color-signature)_46%,transparent)] filter-[drop-shadow(0_0_22px_color-mix(in_oklch,var(--color-signature)_34%,transparent))]" />
            <g transform="translate(210 210) scale(4.2) translate(-12 -12)">
              <path d={EYE_PATH} class="fill-[color-mix(in_oklch,var(--color-signature)_18%,oklch(from_var(--color-black)_l_c_h/0.44))]" />
              <path
                d={EYE_PATH}
                fill="none"
                stroke="var(--card-hover-highlight)"
                stroke-width="1.3"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="filter-[drop-shadow(0_0_8px_color-mix(in_oklch,var(--color-signature)_72%,transparent))]" />
              <g class="origin-[12px_12px] animate-[card-hover-process-scan_7.2s_var(--ease-mech)_infinite] {PAUSED} {PLAY}">
                <path
                  d={IRIS_HEXAGON_PATH}
                  stroke="var(--card-hover-highlight)"
                  stroke-width="1.25"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="origin-[12px_12px] animate-[card-hover-iris-focus_7.2s_var(--ease-mech)_infinite] fill-[color-mix(in_oklch,var(--color-signature)_30%,transparent)] {PAUSED} {PLAY}" />
                <circle cx="12" cy="12" r="0.6" fill="var(--card-hover-highlight)" />
              </g>
            </g>
          </g>
        </svg>
      {/if}

      {#if type === "fractal"}
        <!-- Fractal: Nautilus Spiral Ribbons + Outward Icon Arc + 1:1 Spinning Symbol -->
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-1/2 left-1/2 z-0 aspect-square w-[125cqmax] -translate-x-1/2 -translate-y-1/2 [@media(hover:none)]:hidden">
          <div
            data-card-hover-spiral-layer="1"
            class="absolute inset-0 animate-[card-hover-rotate-full_28s_linear_infinite] bg-cover bg-center opacity-0 [transition:opacity_460ms_var(--ease-out),transform_860ms_var(--ease-drawer),filter_420ms_var(--ease-out)] group-hover/card:transform-[rotate(calc(18deg*var(--card-hover-fractal-twist)))_scale(1.06)] group-hover/card:opacity-[0.96] group-hover/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.32))_contrast(1.14)] group-focus-visible/card:transform-[rotate(calc(18deg*var(--card-hover-fractal-twist)))_scale(1.06)] group-focus-visible/card:opacity-[0.96] group-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.32))_contrast(1.14)] group-has-focus-visible/card:transform-[rotate(calc(18deg*var(--card-hover-fractal-twist)))_scale(1.06)] group-has-focus-visible/card:opacity-[0.96] group-has-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.32))_contrast(1.14)] {PAUSED} {PLAY}"
            style:clip-path={SPIRAL_CLIP_OUTER}
            style:background-image={layer_background}>
          </div>
          <div
            data-card-hover-spiral-layer="2"
            class="absolute inset-0 animate-[card-hover-rotate-full_38s_linear_infinite] bg-cover bg-center opacity-0 [transition:opacity_460ms_var(--ease-out),transform_860ms_var(--ease-drawer),filter_420ms_var(--ease-out)] group-hover/card:transform-[rotate(calc(32deg*var(--card-hover-fractal-twist)))_scale(1.03)] group-hover/card:opacity-[0.98] group-hover/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.42))_contrast(1.18)] group-focus-visible/card:transform-[rotate(calc(32deg*var(--card-hover-fractal-twist)))_scale(1.03)] group-focus-visible/card:opacity-[0.98] group-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.42))_contrast(1.18)] group-has-focus-visible/card:transform-[rotate(calc(32deg*var(--card-hover-fractal-twist)))_scale(1.03)] group-has-focus-visible/card:opacity-[0.98] group-has-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.42))_contrast(1.18)] {PAUSED} {PLAY}"
            style:clip-path={SPIRAL_CLIP_MIDDLE}
            style:background-image={layer_background}>
          </div>
          <div
            data-card-hover-spiral-layer="3"
            class="absolute inset-0 animate-[card-hover-rotate-full_19s_linear_infinite] bg-cover bg-center opacity-0 [transition:opacity_460ms_var(--ease-out),transform_860ms_var(--ease-drawer),filter_420ms_var(--ease-out)] group-hover/card:transform-[rotate(calc(42deg*var(--card-hover-fractal-twist)))_scale(0.96)] group-hover/card:opacity-100 group-hover/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.52))_contrast(1.24)] group-focus-visible/card:transform-[rotate(calc(42deg*var(--card-hover-fractal-twist)))_scale(0.96)] group-focus-visible/card:opacity-100 group-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.52))_contrast(1.24)] group-has-focus-visible/card:transform-[rotate(calc(42deg*var(--card-hover-fractal-twist)))_scale(0.96)] group-has-focus-visible/card:opacity-100 group-has-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.52))_contrast(1.24)] {PAUSED} {PLAY}"
            style:clip-path={SPIRAL_CLIP_INNER}
            style:background-image={layer_background}>
          </div>
        </div>
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square w-[53cqmax] -translate-x-1/2 -translate-y-1/2 scale-[0.76] rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--color-signature)_24%,transparent)_0%,transparent_68%)] opacity-0 [transition:opacity_520ms_var(--ease-out),scale_680ms_var(--ease-drawer)] group-hover/card:scale-[1.1] group-hover/card:opacity-[clamp(0,calc(0.65*var(--card-hover-fractal-spiral-gain)),1)] group-focus-visible/card:scale-[1.1] group-focus-visible/card:opacity-[clamp(0,calc(0.65*var(--card-hover-fractal-spiral-gain)),1)] group-has-focus-visible/card:scale-[1.1] group-has-focus-visible/card:opacity-[clamp(0,calc(0.65*var(--card-hover-fractal-spiral-gain)),1)] [@media(hover:none)]:hidden">
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 420 420"
          class="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square w-[101cqmax] -translate-x-1/2 -translate-y-1/2 overflow-visible [@media(hover:none)]:hidden">
          <defs>
            <clipPath id={`${component_id}-fractal-clip`}>
              <path d={TEARDROP_PATH} />
            </clipPath>
            <radialGradient id={`${component_id}-fractal-fade`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#000000" />
              <stop offset="22%" stop-color="#000000" />
              <stop offset="32%" stop-color="#ffffff" />
              <stop offset="72%" stop-color="#ffffff" stop-opacity="0.78" />
              <stop offset="100%" stop-color="#000000" />
            </radialGradient>
            <mask id={`${component_id}-fractal-mask`}>
              <rect width="420" height="420" fill={`url(#${component_id}-fractal-fade)`} />
            </mask>
          </defs>

          <g mask={`url(#${component_id}-fractal-mask)`}>
            <g class="origin-[210px_210px] animate-[card-hover-transform-rotate-full_22s_linear_infinite] {PAUSED} {PLAY}">
              <g transform="translate(210 210) scale(4.3) translate(-12 -12)">
                <path
                  d={FRACTAL_ARC_OUTWARD}
                  pathLength="100"
                  vector-effect="non-scaling-stroke"
                  fill="none"
                  stroke="var(--card-hover-soft-highlight)"
                  stroke-width="1.45"
                  stroke-linecap="round"
                  class="opacity-0 [stroke-dasharray:100] [stroke-dashoffset:100] [transition:stroke-dashoffset_580ms_var(--ease-drawer)_0ms,opacity_320ms_var(--ease-out)_0ms] group-hover/card:opacity-[clamp(0,calc(0.34*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-fractal-spiral-gain)),0.72)] group-hover/card:[stroke-dashoffset:0] group-hover/card:[transition:stroke-dashoffset_920ms_var(--ease-drawer)_30ms,opacity_480ms_var(--ease-out)_60ms] group-focus-visible/card:opacity-[clamp(0,calc(0.34*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-fractal-spiral-gain)),0.72)] group-focus-visible/card:[stroke-dashoffset:0] group-focus-visible/card:[transition:stroke-dashoffset_920ms_var(--ease-drawer)_30ms,opacity_480ms_var(--ease-out)_60ms] group-has-focus-visible/card:opacity-[clamp(0,calc(0.34*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-fractal-spiral-gain)),0.72)] group-has-focus-visible/card:[stroke-dashoffset:0] group-has-focus-visible/card:[transition:stroke-dashoffset_920ms_var(--ease-drawer)_30ms,opacity_480ms_var(--ease-out)_60ms]" />
                <path
                  d={FRACTAL_ARC_OUTWARD}
                  pathLength="100"
                  vector-effect="non-scaling-stroke"
                  fill="none"
                  stroke="var(--color-signature)"
                  stroke-width="1.05"
                  stroke-linecap="round"
                  transform="rotate(180 12 12)"
                  class="opacity-0 [stroke-dasharray:100] [stroke-dashoffset:100] [transition:stroke-dashoffset_640ms_var(--ease-drawer)_0ms,opacity_320ms_var(--ease-out)_0ms] group-hover/card:opacity-[clamp(0,calc(0.20*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-fractal-spiral-gain)),0.48)] group-hover/card:[stroke-dashoffset:0] group-hover/card:[transition:stroke-dashoffset_1020ms_var(--ease-drawer)_90ms,opacity_540ms_var(--ease-out)_110ms] group-focus-visible/card:opacity-[clamp(0,calc(0.20*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-fractal-spiral-gain)),0.48)] group-focus-visible/card:[stroke-dashoffset:0] group-focus-visible/card:[transition:stroke-dashoffset_1020ms_var(--ease-drawer)_90ms,opacity_540ms_var(--ease-out)_110ms] group-has-focus-visible/card:opacity-[clamp(0,calc(0.20*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-fractal-spiral-gain)),0.48)] group-has-focus-visible/card:[stroke-dashoffset:0] group-has-focus-visible/card:[transition:stroke-dashoffset_1020ms_var(--ease-drawer)_90ms,opacity_540ms_var(--ease-out)_110ms]" />
                <path
                  d={FRACTAL_ARC_OUTWARD}
                  pathLength="100"
                  vector-effect="non-scaling-stroke"
                  fill="none"
                  stroke="var(--card-hover-highlight)"
                  stroke-width="1.9"
                  stroke-linecap="round"
                  class="opacity-0 filter-[drop-shadow(0_0_6px_color-mix(in_oklch,var(--color-signature)_72%,transparent))] [stroke-dasharray:22_120] [stroke-dashoffset:100] group-hover/card:animate-[card-hover-spiral-ignite_760ms_var(--ease-drawer)_forwards] group-focus-visible/card:animate-[card-hover-spiral-ignite_760ms_var(--ease-drawer)_forwards] group-has-focus-visible/card:animate-[card-hover-spiral-ignite_760ms_var(--ease-drawer)_forwards]" />
              </g>
            </g>
          </g>

          <g
            class="origin-[210px_210px] scale-[0.72] opacity-0 [transition:opacity_300ms_var(--ease-out)_0ms,scale_460ms_var(--ease-drawer)_0ms] group-hover/card:scale-100 group-hover/card:opacity-100 group-hover/card:[transition:opacity_420ms_var(--ease-out)_120ms,scale_580ms_var(--ease-drawer)_100ms] group-focus-visible/card:scale-100 group-focus-visible/card:opacity-100 group-focus-visible/card:[transition:opacity_420ms_var(--ease-out)_120ms,scale_580ms_var(--ease-drawer)_100ms] group-has-focus-visible/card:scale-100 group-has-focus-visible/card:opacity-100 group-has-focus-visible/card:[transition:opacity_420ms_var(--ease-out)_120ms,scale_580ms_var(--ease-drawer)_100ms]">
            <g class="origin-[210px_210px] animate-[card-hover-gentle-breathe_5.2s_ease-in-out_infinite] {PAUSED} {PLAY}">
              <circle
                cx="210"
                cy="210"
                r="46"
                stroke-width="1.15"
                class="fill-[oklch(from_var(--color-chalk)_l_c_h/calc(var(--card-hover-active-opacity)*0.68))] stroke-[color-mix(in_oklch,var(--color-signature)_46%,transparent)] filter-[drop-shadow(0_0_24px_color-mix(in_oklch,var(--color-signature)_36%,transparent))]" />
              <g transform="translate(210 210) scale(4.3) translate(-12 -12)">
                <path d={TEARDROP_PATH} class="fill-[color-mix(in_oklch,var(--color-signature)_18%,oklch(from_var(--color-black)_l_c_h/0.44))]" />
                <g clip-path={`url(#${component_id}-fractal-clip)`}>
                  <path
                    d={FRACTAL_SPIRAL_EXTENDED}
                    fill="none"
                    stroke="var(--card-hover-highlight)"
                    stroke-width="1.3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="origin-[12px_12px] animate-[card-hover-transform-rotate-full_6.4s_linear_infinite] filter-[drop-shadow(0_0_8px_color-mix(in_oklch,var(--color-signature)_72%,transparent))] {PAUSED} {PLAY}" />
                </g>
                <path
                  d={TEARDROP_PATH}
                  fill="none"
                  stroke="var(--card-hover-highlight)"
                  stroke-width="1.3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="filter-[drop-shadow(0_0_8px_color-mix(in_oklch,var(--color-signature)_72%,transparent))]" />
              </g>
            </g>
          </g>
        </svg>
      {/if}

      {#if type === "user"}
        <!-- User Persona: Vesica Eye-Lenses + Pointer-Tracked Pupil -->
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-1/2 left-1/2 z-0 aspect-square w-[122cqmax] -translate-x-1/2 -translate-y-1/2 [@media(hover:none)]:hidden">
          <div class="absolute inset-0 animate-[card-hover-lens-pulse_6.4s_ease-in-out_infinite] {PAUSED} {PLAY}">
            <div
              data-card-hover-lens-layer="1"
              class="absolute inset-0 animate-[card-hover-rotate-full_30s_linear_infinite] bg-cover bg-center opacity-0 [transition:opacity_460ms_var(--ease-out),transform_840ms_var(--ease-drawer),filter_420ms_var(--ease-out)] group-hover/card:transform-[rotate(calc(24deg*var(--card-hover-user-twist)))_scale(1.06)] group-hover/card:opacity-[0.96] group-hover/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.32))_contrast(1.14)] group-focus-visible/card:transform-[rotate(calc(24deg*var(--card-hover-user-twist)))_scale(1.06)] group-focus-visible/card:opacity-[0.96] group-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.32))_contrast(1.14)] group-has-focus-visible/card:transform-[rotate(calc(24deg*var(--card-hover-user-twist)))_scale(1.06)] group-has-focus-visible/card:opacity-[0.96] group-has-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.32))_contrast(1.14)] {PAUSED} {PLAY}"
              style:clip-path={VESICA_CLIP_OUTER}
              style:background-image={layer_background}>
            </div>
            <div
              data-card-hover-lens-layer="2"
              class="absolute inset-0 animate-[card-hover-rotate-full_23s_linear_infinite_reverse] bg-cover bg-center opacity-0 [transition:opacity_460ms_var(--ease-out),transform_840ms_var(--ease-drawer),filter_420ms_var(--ease-out)] group-hover/card:transform-[rotate(calc(-36deg*var(--card-hover-user-twist)))_scale(1.02)] group-hover/card:opacity-[0.98] group-hover/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.42))_contrast(1.18)] group-focus-visible/card:transform-[rotate(calc(-36deg*var(--card-hover-user-twist)))_scale(1.02)] group-focus-visible/card:opacity-[0.98] group-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.42))_contrast(1.18)] group-has-focus-visible/card:transform-[rotate(calc(-36deg*var(--card-hover-user-twist)))_scale(1.02)] group-has-focus-visible/card:opacity-[0.98] group-has-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.42))_contrast(1.18)] {PAUSED} {PLAY}"
              style:clip-path={VESICA_CLIP_MIDDLE}
              style:background-image={layer_background}>
            </div>
            <div
              data-card-hover-lens-layer="3"
              class="absolute inset-0 animate-[card-hover-rotate-full_17s_linear_infinite] bg-cover bg-center opacity-0 [transition:opacity_460ms_var(--ease-out),transform_840ms_var(--ease-drawer),filter_420ms_var(--ease-out)] group-hover/card:transform-[rotate(calc(52deg*var(--card-hover-user-twist)))_scale(0.95)] group-hover/card:opacity-100 group-hover/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.52))_contrast(1.24)] group-focus-visible/card:transform-[rotate(calc(52deg*var(--card-hover-user-twist)))_scale(0.95)] group-focus-visible/card:opacity-100 group-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.52))_contrast(1.24)] group-has-focus-visible/card:transform-[rotate(calc(52deg*var(--card-hover-user-twist)))_scale(0.95)] group-has-focus-visible/card:opacity-100 group-has-focus-visible/card:filter-[brightness(calc(1-var(--card-hover-active-opacity)*0.52))_contrast(1.24)] {PAUSED} {PLAY}"
              style:clip-path={VESICA_CLIP_INNER}
              style:background-image={layer_background}>
            </div>
          </div>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 420 420"
          class="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square w-[110cqmax] -translate-x-1/2 -translate-y-1/2 overflow-visible [@media(hover:none)]:hidden">
          <circle
            cx="210"
            cy="210"
            r="142"
            fill="none"
            stroke="var(--color-signature)"
            stroke-width="0.75"
            stroke-dasharray="18 10"
            class="origin-[210px_210px] scale-[0.84] animate-[card-hover-aura-breathe_7.6s_ease-in-out_infinite] opacity-0 [transition:opacity_460ms_var(--ease-out),scale_620ms_var(--ease-drawer)] group-hover/card:scale-100 group-hover/card:opacity-[clamp(0,calc(0.36*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-user-ring-gain)),0.75)] group-focus-visible/card:scale-100 group-focus-visible/card:opacity-[clamp(0,calc(0.36*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-user-ring-gain)),0.75)] group-has-focus-visible/card:scale-100 group-has-focus-visible/card:opacity-[clamp(0,calc(0.36*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-user-ring-gain)),0.75)] {PAUSED} {PLAY}" />
          <circle
            cx="210"
            cy="210"
            r="96"
            fill="none"
            stroke="var(--card-hover-soft-highlight)"
            stroke-width="0.7"
            class="origin-[210px_210px] scale-[0.84] animate-[card-hover-aura-breathe_7.6s_ease-in-out_infinite] opacity-0 [animation-delay:-3.8s] [transition:opacity_460ms_var(--ease-out),scale_620ms_var(--ease-drawer)] group-hover/card:scale-100 group-hover/card:opacity-[clamp(0,calc(0.36*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-user-ring-gain)),0.75)] group-focus-visible/card:scale-100 group-focus-visible/card:opacity-[clamp(0,calc(0.36*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-user-ring-gain)),0.75)] group-has-focus-visible/card:scale-100 group-has-focus-visible/card:opacity-[clamp(0,calc(0.36*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-user-ring-gain)),0.75)] {PAUSED} {PLAY}" />
          <circle
            cx="210"
            cy="210"
            r="46"
            fill="none"
            stroke="var(--card-hover-highlight)"
            stroke-width="1.4"
            class="origin-[210px_210px] scale-[0.35] opacity-0 group-hover/card:animate-[card-hover-wake-bloom_820ms_var(--ease-drawer)_forwards] group-focus-visible/card:animate-[card-hover-wake-bloom_820ms_var(--ease-drawer)_forwards] group-has-focus-visible/card:animate-[card-hover-wake-bloom_820ms_var(--ease-drawer)_forwards]" />
          <circle
            cx="210"
            cy="210"
            r="48"
            fill="none"
            stroke="var(--color-signature)"
            stroke-width="1.05"
            class="origin-[210px_210px] scale-[0.5] animate-[card-hover-heartbeat-ripple_5.4s_cubic-bezier(0.22,1,0.36,1)_infinite] opacity-0 {PAUSED} {PLAY}" />
          <circle
            cx="210"
            cy="210"
            r="48"
            fill="none"
            stroke="var(--card-hover-soft-highlight)"
            stroke-width="1.05"
            class="origin-[210px_210px] scale-[0.5] animate-[card-hover-heartbeat-ripple_5.4s_cubic-bezier(0.22,1,0.36,1)_infinite] opacity-0 [animation-delay:2.7s] {PAUSED} {PLAY}" />
          <g
            class="origin-[210px_210px] scale-[0.76] animate-[card-hover-aura-breathe_6.2s_ease-in-out_infinite] opacity-0 [transition:opacity_420ms_var(--ease-out)_0ms,scale_560ms_var(--ease-drawer)_0ms] group-hover/card:scale-100 group-hover/card:opacity-[clamp(0,calc(0.26*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-user-pulse-gain)),0.6)] group-hover/card:[transition:opacity_560ms_var(--ease-out)_140ms,scale_720ms_var(--ease-drawer)_120ms] group-focus-visible/card:scale-100 group-focus-visible/card:opacity-[clamp(0,calc(0.26*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-user-pulse-gain)),0.6)] group-focus-visible/card:[transition:opacity_560ms_var(--ease-out)_140ms,scale_720ms_var(--ease-drawer)_120ms] group-has-focus-visible/card:scale-100 group-has-focus-visible/card:opacity-[clamp(0,calc(0.26*max(var(--card-hover-rest-opacity),0.25)*var(--card-hover-user-pulse-gain)),0.6)] group-has-focus-visible/card:[transition:opacity_560ms_var(--ease-out)_140ms,scale_720ms_var(--ease-drawer)_120ms] {PAUSED} {PLAY}">
            <g transform="translate(210 210) scale(7.4) translate(-12 -12)">
              <path d={EYE_PATH} fill="none" stroke="var(--card-hover-soft-highlight)" stroke-width="0.7" />
            </g>
          </g>
          <g
            class="origin-[210px_210px] scale-x-[0.86] scale-y-[0.18] opacity-0 [transition:opacity_280ms_var(--ease-out)_0ms,scale_420ms_var(--ease-drawer)_0ms] group-hover/card:scale-x-100 group-hover/card:scale-y-100 group-hover/card:opacity-100 group-hover/card:[transition:opacity_420ms_var(--ease-out)_90ms,scale_640ms_var(--ease-drawer)_70ms] group-focus-visible/card:scale-x-100 group-focus-visible/card:scale-y-100 group-focus-visible/card:opacity-100 group-focus-visible/card:[transition:opacity_420ms_var(--ease-out)_90ms,scale_640ms_var(--ease-drawer)_70ms] group-has-focus-visible/card:scale-x-100 group-has-focus-visible/card:scale-y-100 group-has-focus-visible/card:opacity-100 group-has-focus-visible/card:[transition:opacity_420ms_var(--ease-out)_90ms,scale_640ms_var(--ease-drawer)_70ms]">
            <circle
              cx="210"
              cy="210"
              r="46"
              stroke-width="1.1"
              class="fill-[oklch(from_var(--color-chalk)_l_c_h/calc(var(--card-hover-active-opacity)*0.64))] stroke-[color-mix(in_oklch,var(--color-signature)_42%,transparent)] filter-[drop-shadow(0_0_24px_color-mix(in_oklch,var(--color-signature)_34%,transparent))]" />
            <g transform="translate(210 210) scale(4.2) translate(-12 -12)">
              <g class="origin-[12px_12px] animate-[card-hover-natural-blink_5.4s_ease-in-out_infinite] {PAUSED} {PLAY}">
                <path d={EYE_PATH} class="fill-[color-mix(in_oklch,var(--color-signature)_18%,oklch(from_var(--color-black)_l_c_h/0.44))]" />
                <path
                  d={EYE_PATH}
                  fill="none"
                  stroke="var(--card-hover-highlight)"
                  stroke-width="1.3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="filter-[drop-shadow(0_0_8px_color-mix(in_oklch,var(--color-signature)_72%,transparent))]" />
                <g
                  class="transform-[translate(var(--card-hover-pupil-x,0px),var(--card-hover-pupil-y,0px))] transition-transform duration-110 ease-[cubic-bezier(0.22,1,0.36,1)]">
                  <path
                    d={PUPIL_PATH}
                    stroke="var(--card-hover-highlight)"
                    stroke-width="1.3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="fill-[color-mix(in_oklch,var(--color-signature)_34%,transparent)]" />
                </g>
              </g>
            </g>
          </g>
        </svg>
      {/if}
    {/if}

    <!-- Shared calm HUD wing geometry leaving a 112px clear center window -->
    {#if actions.length > 0}
      <div
        class={[
          "pointer-events-none absolute inset-0 z-20 grid gap-tight p-3 opacity-0 [transition:opacity_220ms_var(--ease-out)_0ms] group-hover/card:opacity-100 group-hover/card:[transition:opacity_280ms_var(--ease-out)_170ms] group-focus-visible/card:opacity-100 group-focus-visible/card:[transition:opacity_280ms_var(--ease-out)_170ms] group-has-focus-visible/card:opacity-100 group-has-focus-visible/card:[transition:opacity_280ms_var(--ease-out)_170ms] motion-reduce:transition-none [@media(hover:none)]:opacity-100",
          type === "fractal" ? "grid-cols-[1fr_112px_1fr] grid-rows-1 items-center" : "grid-cols-1 grid-rows-[auto_112px_auto] content-center",
        ]}>
        <div
          class={[
            "flex flex-col gap-tight [transition:transform_420ms_var(--ease-drawer)_0ms] group-hover/card:transform-[translate3d(0,0,0)] group-hover/card:[transition:transform_460ms_var(--ease-drawer)_150ms] group-focus-visible/card:transform-[translate3d(0,0,0)] group-focus-visible/card:[transition:transform_460ms_var(--ease-drawer)_150ms] group-has-focus-visible/card:transform-[translate3d(0,0,0)] group-has-focus-visible/card:[transition:transform_460ms_var(--ease-drawer)_150ms] motion-reduce:transition-none [@media(hover:none)]:transform-[translate3d(0,0,0)]",
            type === "fractal" ? "transform-[translate3d(-14px,0,0)]" : "transform-[translate3d(0,-14px,0)]",
          ]}>
          {#each wing_first as action (action.label)}
            {@render action_pill(action)}
          {/each}
        </div>
        <div aria-hidden="true" class="pointer-events-none"></div>
        <div
          class={[
            "flex flex-col gap-tight [transition:transform_420ms_var(--ease-drawer)_0ms] group-hover/card:transform-[translate3d(0,0,0)] group-hover/card:[transition:transform_460ms_var(--ease-drawer)_150ms] group-focus-visible/card:transform-[translate3d(0,0,0)] group-focus-visible/card:[transition:transform_460ms_var(--ease-drawer)_150ms] group-has-focus-visible/card:transform-[translate3d(0,0,0)] group-has-focus-visible/card:[transition:transform_460ms_var(--ease-drawer)_150ms] motion-reduce:transition-none [@media(hover:none)]:transform-[translate3d(0,0,0)]",
            type === "fractal" ? "transform-[translate3d(14px,0,0)]" : "transform-[translate3d(0,14px,0)]",
          ]}>
          {#each wing_second as action (action.label)}
            {@render action_pill(action)}
          {/each}
        </div>
      </div>
    {/if}
  </div>
{/if}
