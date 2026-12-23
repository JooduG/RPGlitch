<script module>
  const EYE_PATH = "M3 12C6.5 8.5 9.2 6.5 12 6.5C14.8 6.5 17.5 8.5 21 12C17.5 15.5 14.8 17.5 12 17.5C9.2 17.5 6.5 15.5 3 12Z";
  const PUPIL_PATH = "M9.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0";
  const IRIS_HEX_PATH = "M12 9L14.6 10.5V13.5L12 15L9.4 13.5V10.5Z";
  const FRACTAL_PATH =
    "M12 3C15.5 6.5 17.5 9.2 17.5 12C17.5 14.8 15.5 17.5 12 21C8.5 17.5 6.5 14.8 6.5 12C6.5 9.2 8.5 6.5 12 3ZM6.5 12A4.5 4.5 0 0 1 15.5 12A3 3 0 0 1 9.5 12A1.75 1.75 0 0 1 13 12";
  const FRACTAL_DIAMOND = "M12 3C15.5 6.5 17.5 9.2 17.5 12C17.5 14.8 15.5 17.5 12 21C8.5 17.5 6.5 14.8 6.5 12C6.5 9.2 8.5 6.5 12 3Z";
  const HERO_HEX_POINTS = "210,160 253,185 253,235 210,260 167,235 167,185";
  const WEDGES = Array.from({ length: 8 }, (_, i) => i);
  const ECHOES = Array.from({ length: 4 }, (_, i) => i);

  function spiral_path(turns = 2.25, r_min = 6, r_max = 152, steps = 64) {
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * turns * Math.PI * 2 - Math.PI / 2;
      const r = r_min + (r_max - r_min) * t;
      d += `${i === 0 ? "M" : "L"}${(210 + Math.cos(a) * r).toFixed(1)} ${(210 + Math.sin(a) * r).toFixed(1)}`;
    }
    return d;
  }

  const SPIRAL_D = spiral_path();

  function tick_lines(count, r_inner, r_outer, offset_deg = 0) {
    return Array.from({ length: count }, (_, i) => {
      const a = (((i * 360) / count + offset_deg) * Math.PI) / 180;
      return {
        x1: (210 + Math.cos(a) * r_inner).toFixed(1),
        y1: (210 + Math.sin(a) * r_inner).toFixed(1),
        x2: (210 + Math.cos(a) * r_outer).toFixed(1),
        y2: (210 + Math.sin(a) * r_outer).toFixed(1),
      };
    });
  }

  const TICKS_OUTER = tick_lines(12, 152, 165);
  const TICKS_INNER = tick_lines(6, 104, 116, 15);
  const BEAMS = tick_lines(6, 98, 142, 30);
</script>

<script>
  /**
   * @file src/ui/organisms/CardHover.svelte
   * Final Trinity hover stage for filled Storyboard slots (internal to EntityCard).
   * ai = stepped hex-lens optics, fractal = 8x kaleidoscope spirals, user = waking eye.
   * The root receives pointer tracking (user type); all decorative layers and the
   * HUD wrapper stay pointer-events-none so card pickup clicks pass through,
   * while HUD buttons re-enable hit-testing and stop propagation.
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
   * @property {Array<{ label: string, icon?: string, handler?: () => void }>} [actions]
   */

  /** @type {Props} */
  let { type, entity, signature_color = "var(--color-gunmetal)", actions = [] } = $props();

  let warmed = $state(false);
  const is_reduced = $derived(motion.is_reduced);
  const tracking = $derived(type === "user" && !is_reduced);
  const portrait_url = $derived(entity?.profile_picture || "");
  const layer_background = $derived(portrait_url ? `url("${portrait_url}")` : `linear-gradient(135deg, ${signature_color}, var(--color-black))`);
  const abyss_background = $derived(
    type === "user" ?
      "radial-gradient(circle at var(--ch-mx, 50%) var(--ch-my, 50%), color-mix(in oklch, var(--color-signature) 22%, oklch(from var(--color-black) l c h / 0.24)) 0%, color-mix(in oklch, var(--color-signature) 10%, oklch(from var(--color-black) l c h / 0.52)) 46%, oklch(from var(--color-black) l c h / 0.72) 100%)"
    : "radial-gradient(circle at 50% 50%, oklch(from var(--color-black) l c h / 0.76) 0%, color-mix(in oklch, var(--color-signature) 13%, oklch(from var(--color-black) l c h / 0.54)) 42%, color-mix(in oklch, var(--color-signature) 9%, oklch(from var(--color-black) l c h / 0.42)) 72%, oklch(from var(--color-black) l c h / 0.66) 100%)",
  );

  let raf_id = 0;
  let pending_point = null;

  const PLAY = "group-hover/card:[animation-play-state:running] group-focus-within/card:[animation-play-state:running]";
  const PAUSED = "[animation-play-state:paused]";

  function handle_pointer_move(e) {
    pending_point = { x: e.clientX, y: e.clientY, el: e.currentTarget };
    if (raf_id) return;
    raf_id = requestAnimationFrame(() => {
      raf_id = 0;
      const p = pending_point;
      if (!p) return;
      const rect = p.el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(-1, Math.min(1, ((p.x - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((p.y - rect.top) / rect.height) * 2 - 1));
      p.el.style.setProperty("--ch-ux", `${(nx * 1.6).toFixed(2)}px`);
      p.el.style.setProperty("--ch-uy", `${(ny * 1.6).toFixed(2)}px`);
      p.el.style.setProperty("--ch-mx", `${(((p.x - rect.left) / rect.width) * 100).toFixed(1)}%`);
      p.el.style.setProperty("--ch-my", `${(((p.y - rect.top) / rect.height) * 100).toFixed(1)}%`);
    });
  }

  function handle_pointer_leave(e) {
    pending_point = null;
    e.currentTarget.style.setProperty("--ch-ux", "0px");
    e.currentTarget.style.setProperty("--ch-uy", "0px");
    e.currentTarget.style.setProperty("--ch-mx", "50%");
    e.currentTarget.style.setProperty("--ch-my", "50%");
  }

  onDestroy(() => {
    if (raf_id) cancelAnimationFrame(raf_id);
  });
</script>

{#if !app.transitioning_profile}
  <div
    data-card-hover
    role="presentation"
    class="[container-type:size] pointer-events-auto absolute inset-0 overflow-hidden"
    style:--color-signature={signature_color}
    style:--ch-rest-opacity="0.50"
    style:--ch-hover-opacity="0.75"
    style:--ch-glass-blur="18px"
    style:--ch-light="color-mix(in oklch, var(--color-signature) 62%, var(--color-frisk))"
    style:--ch-soft-light="color-mix(in oklch, var(--color-signature) 78%, var(--color-frisk))"
    style:--f6-twist="2"
    style:--f6-spiral-gain="1.25"
    style:--u1-pulse-gain="1"
    onmouseenter={() => (warmed = true)}
    onfocusin={() => (warmed = true)}
    onpointermove={tracking ? handle_pointer_move : undefined}
    onpointerleave={tracking ? handle_pointer_leave : undefined}>
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 z-10 opacity-[var(--ch-rest-opacity)] transition-opacity duration-standard ease-out group-focus-within/card:opacity-[var(--ch-hover-opacity)] group-hover/card:opacity-[var(--ch-hover-opacity)] motion-reduce:transition-none [@media(hover:none)]:opacity-30"
      style:background={abyss_background}>
    </div>

    {#if is_reduced}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 420"
        class="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square w-[52cqmin] -translate-x-1/2 -translate-y-1/2 opacity-80">
        {#if type === "ai"}
          <polygon
            points={HERO_HEX_POINTS}
            fill="oklch(from var(--color-chalk) l c h / calc(var(--ch-hover-opacity) * 0.62))"
            stroke="var(--ch-light)"
            stroke-width="1.3"
            stroke-linejoin="round" />
          <g transform="translate(210 210) scale(4.2) translate(-12 -12)">
            <path d={EYE_PATH} fill="none" stroke="var(--ch-light)" stroke-width="1.3" stroke-linejoin="round" />
            <path d={IRIS_HEX_PATH} fill="var(--ch-light)" stroke="none" />
            <circle cx="12" cy="12" r="0.6" fill="var(--color-black)" />
          </g>
        {:else if type === "user"}
          <circle cx="210" cy="210" r="46" fill="none" stroke="var(--ch-light)" stroke-width="1.3" />
          <g transform="translate(210 210) scale(4.2) translate(-12 -12)">
            <path d={EYE_PATH} fill="none" stroke="var(--ch-light)" stroke-width="1.3" stroke-linejoin="round" />
            <path d={PUPIL_PATH} fill="var(--ch-light)" stroke="none" />
          </g>
        {:else}
          <circle cx="210" cy="210" r="46" fill="none" stroke="var(--ch-light)" stroke-width="1.3" />
          <g transform="translate(210 210) scale(4.3) translate(-12 -12)">
            <path d={FRACTAL_DIAMOND} fill="color-mix(in oklch, var(--color-signature) 18%, oklch(from var(--color-black) l c h / 0.42))" />
            <path d={FRACTAL_PATH} fill="none" stroke="var(--ch-light)" stroke-width="1.3" stroke-linejoin="round" />
          </g>
        {/if}
      </svg>
    {:else if warmed}
      {#if type === "ai"}
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-1/2 left-1/2 z-0 aspect-square w-[112cqmin] -translate-x-1/2 -translate-y-1/2 [@media(hover:none)]:hidden">
          <div
            data-ch-hex-layer="1"
            class="absolute inset-0 animate-[ch-hex-cw-12_22s_var(--ease-mech)_infinite] bg-cover bg-center opacity-0 [clip-path:polygon(50%_3%,90.7%_26.5%,90.7%_73.5%,50%_97%,9.3%_73.5%,9.3%_26.5%)] [transition:scale_480ms_var(--ease-mech),opacity_360ms_var(--ease-out),filter_340ms_var(--ease-out)] group-focus-within/card:scale-105 group-focus-within/card:opacity-100 group-hover/card:scale-105 group-hover/card:opacity-100 {PAUSED} {PLAY}"
            style:background-image={layer_background}>
          </div>
          <div
            data-ch-hex-layer="2"
            class="absolute inset-0 animate-[ch-hex-ccw-6_11s_var(--ease-mech)_infinite] bg-cover bg-center opacity-0 [clip-path:polygon(50%_16.5%,79%_33.25%,79%_66.75%,50%_83.5%,21%_66.75%,21%_33.25%)] [transition:scale_480ms_var(--ease-mech)_55ms,opacity_360ms_var(--ease-out)_55ms,filter_340ms_var(--ease-out)_55ms] group-focus-within/card:scale-[1.01] group-focus-within/card:opacity-100 group-hover/card:scale-[1.01] group-hover/card:opacity-100 {PAUSED} {PLAY}"
            style:background-image={layer_background}>
          </div>
          <div
            data-ch-hex-layer="3"
            class="absolute inset-0 animate-[ch-hex-cw-6_11s_var(--ease-mech)_infinite] bg-cover bg-center opacity-0 [clip-path:polygon(50%_29%,68.2%_39.5%,68.2%_60.5%,50%_71%,31.8%_60.5%,31.8%_39.5%)] [transition:scale_480ms_var(--ease-mech)_110ms,opacity_360ms_var(--ease-out)_110ms,filter_340ms_var(--ease-out)_110ms] group-focus-within/card:scale-[0.97] group-focus-within/card:opacity-100 group-hover/card:scale-[0.97] group-hover/card:opacity-100 {PAUSED} {PLAY}"
            style:background-image={layer_background}>
          </div>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 420 420"
          class="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square w-[118cqmin] -translate-x-1/2 -translate-y-1/2 overflow-visible [@media(hover:none)]:hidden">
          <g
            fill="none"
            stroke="var(--color-signature)"
            class="[transform-origin:210px_210px] scale-[1.08] animate-[ch-hex-cw-12_22s_var(--ease-mech)_infinite] opacity-0 [transition:scale_420ms_var(--ease-drawer),opacity_280ms_var(--ease-out)] group-focus-within/card:scale-100 group-focus-within/card:opacity-100 group-hover/card:scale-100 group-hover/card:opacity-100 {PAUSED} {PLAY}">
            <circle cx="210" cy="210" r="144" stroke-width="0.75" stroke-dasharray="28 10 3 10" opacity="0.75" />
            {#each TICKS_OUTER as t (t.x1 + "/" + t.y1)}
              <line x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke-width="1.5" />
            {/each}
          </g>
          <g
            fill="none"
            stroke="var(--ch-soft-light)"
            class="[transform-origin:210px_210px] scale-[0.86] animate-[ch-hex-ccw-6_11s_var(--ease-mech)_infinite] opacity-0 [transition:scale_420ms_var(--ease-drawer),opacity_280ms_var(--ease-out)] group-focus-within/card:scale-100 group-focus-within/card:opacity-100 group-hover/card:scale-100 group-hover/card:opacity-100 {PAUSED} {PLAY}">
            <circle cx="210" cy="210" r="95" stroke-width="0.8" stroke-dasharray="20 8" opacity="0.65" />
            {#each TICKS_INNER as t (t.x1 + "/" + t.y1)}
              <line x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke-width="1.25" />
            {/each}
          </g>
          <g fill="none" stroke="var(--color-signature)" stroke-linecap="round">
            {#each BEAMS as b (b.x1 + "/" + b.y1)}
              <line
                x1={b.x1}
                y1={b.y1}
                x2={b.x2}
                y2={b.y2}
                pathLength="100"
                stroke-width="1.1"
                class="opacity-0 [stroke-dasharray:100] [stroke-dashoffset:100] [transition:stroke-dashoffset_520ms_var(--ease-drawer)_30ms,opacity_380ms_var(--ease-out)_40ms] group-focus-within/card:opacity-70 group-focus-within/card:[stroke-dashoffset:0] group-hover/card:opacity-70 group-hover/card:[stroke-dashoffset:0]" />
            {/each}
          </g>
          <polygon
            points={HERO_HEX_POINTS}
            fill="none"
            stroke="var(--ch-light)"
            stroke-width="1.3"
            stroke-linejoin="round"
            class="opacity-0 [filter:drop-shadow(0_0_5px_color-mix(in_oklch,var(--color-signature)_68%,transparent))] [stroke-dasharray:18_124] group-focus-within/card:animate-[ch-aperture-lock_560ms_var(--ease-mech)_forwards] group-hover/card:animate-[ch-aperture-lock_560ms_var(--ease-mech)_forwards]" />
          <polygon
            points={HERO_HEX_POINTS}
            fill="none"
            stroke="var(--ch-light)"
            stroke-width="1.3"
            stroke-linejoin="round"
            class="opacity-0 [filter:drop-shadow(0_0_5px_color-mix(in_oklch,var(--color-signature)_68%,transparent))] [animation-delay:55ms] [stroke-dasharray:18_124] group-focus-within/card:animate-[ch-aperture-lock_560ms_var(--ease-mech)_forwards] group-hover/card:animate-[ch-aperture-lock_560ms_var(--ease-mech)_forwards]" />
          <g
            class="[transform-origin:210px_210px] scale-[0.84] opacity-0 [transition:opacity_360ms_var(--ease-out)_100ms,scale_460ms_var(--ease-drawer)_80ms] group-focus-within/card:scale-100 group-focus-within/card:opacity-100 group-hover/card:scale-100 group-hover/card:opacity-100">
            <polygon
              points={HERO_HEX_POINTS}
              stroke-width="1.1"
              class="fill-[oklch(from_var(--color-chalk)_l_c_h/calc(var(--ch-hover-opacity)*0.66))] stroke-[color-mix(in_oklch,var(--color-signature)_42%,transparent)]" />
            <g transform="translate(210 210) scale(4.2) translate(-12 -12)">
              <path d={EYE_PATH} class="fill-[color-mix(in_oklch,var(--color-signature)_18%,oklch(from_var(--color-black)_l_c_h/0.48))]" />
              <path d={EYE_PATH} fill="none" stroke="var(--ch-light)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
              <g class="animate-[ch-scan-pos_6.6s_cubic-bezier(0.76,0,0.2,1)_infinite] {PAUSED} {PLAY}">
                <path
                  d={IRIS_HEX_PATH}
                  stroke="var(--ch-light)"
                  stroke-width="1.3"
                  stroke-linejoin="round"
                  class="[transform-origin:12px_12px] animate-[ch-iris-focus_6.6s_cubic-bezier(0.76,0,0.2,1)_infinite] fill-[color-mix(in_oklch,var(--color-signature)_24%,transparent)] {PAUSED} {PLAY}" />
                <circle cx="12" cy="12" r="0.6" fill="var(--ch-light)" opacity="0.85" />
              </g>
            </g>
          </g>
        </svg>
      {/if}

      {#if type === "fractal"}
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-1/2 left-1/2 z-0 aspect-square w-[135cqmin] -translate-x-1/2 -translate-y-1/2 scale-[1.12] opacity-0 transition duration-[780ms] ease-[var(--ease-drawer)] group-focus-within/card:scale-100 group-focus-within/card:opacity-100 group-focus-within/card:[filter:brightness(0.82)_contrast(1.16)_saturate(1.14)] group-hover/card:scale-100 group-hover/card:opacity-100 group-hover/card:[filter:brightness(0.82)_contrast(1.16)_saturate(1.14)] motion-reduce:transition-none [@media(hover:none)]:hidden">
          <div class="absolute inset-0 animate-[ch-kaleido-orbit_62s_linear_infinite] {PAUSED} {PLAY}">
            {#each WEDGES as i (i)}
              <div
                data-ch-wedge
                class="absolute inset-0 [clip-path:polygon(50%_50%,28.6%_0%,71.4%_0%)]"
                style:transform={`rotate(${i * 45}deg)${i % 2 === 1 ? " scaleX(-1)" : ""}`}>
                <div class="absolute -inset-[42%] animate-[ch-kaleido-drift_17s_ease-in-out_infinite] {PAUSED} {PLAY}">
                  <div
                    class="absolute inset-0 animate-[ch-kaleido-tumble_23s_linear_infinite] bg-cover bg-center {PAUSED} {PLAY}"
                    style:background-image={layer_background}>
                  </div>
                </div>
              </div>
            {/each}
          </div>
        </div>
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-500 ease-out group-focus-within/card:opacity-[calc(0.45*var(--f6-spiral-gain))] group-hover/card:opacity-[calc(0.45*var(--f6-spiral-gain))] motion-reduce:transition-none [@media(hover:none)]:hidden"
          style:background="repeating-conic-gradient(from 22.5deg at 50% 50%, color-mix(in oklch, var(--ch-soft-light) 26%, transparent) 0deg 0.8deg,
          transparent 0.8deg 45deg)">
        </div>
        <div
          aria-hidden="true"
          class="pointer-events-none absolute -inset-[30%] z-10 animate-[ch-kaleido-orbit_46s_linear_infinite] rounded-full [mask-image:radial-gradient(closest-side,transparent_55%,black_78%,transparent_98%)] opacity-0 transition-opacity duration-500 ease-out [animation-direction:reverse] {PAUSED} {PLAY} group-focus-within/card:opacity-[calc(0.24*var(--f6-spiral-gain))] group-hover/card:opacity-[calc(0.24*var(--f6-spiral-gain))] motion-reduce:transition-none [@media(hover:none)]:hidden"
          style:background="conic-gradient(from 0deg, transparent 0deg, color-mix(in oklch, var(--color-signature) 68%, transparent) 55deg, transparent 130deg,
          color-mix(in oklch, var(--color-signature) 38%, transparent) 210deg, transparent 300deg)">
        </div>
        {#each ECHOES as i (i)}
          <svg
            aria-hidden="true"
            viewBox="0 0 420 420"
            class="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square w-[58cqmin] -translate-x-1/2 -translate-y-1/2 [transform:scale(0.32)_rotate(0deg)] opacity-0 transition duration-[980ms] ease-[var(--ease-drawer)] group-focus-within/card:[transform:scale(var(--ch-echo-scale))_rotate(var(--ch-echo-rot))] group-focus-within/card:opacity-[clamp(0,calc((0.36-var(--ch-si)*0.055)*max(var(--ch-rest-opacity),0.25)*var(--f6-spiral-gain)),0.72)] group-hover/card:[transform:scale(var(--ch-echo-scale))_rotate(var(--ch-echo-rot))] group-hover/card:opacity-[clamp(0,calc((0.36-var(--ch-si)*0.055)*max(var(--ch-rest-opacity),0.25)*var(--f6-spiral-gain)),0.72)] motion-reduce:transition-none [@media(hover:none)]:hidden"
            style:--ch-si={i + 1}
            style:--ch-echo-scale={0.56 + (i + 1) * 0.34}
            style:--ch-echo-rot={`${(i + 1) * 38}deg`}>
            <path d={SPIRAL_D} fill="none" stroke="var(--ch-soft-light)" stroke-width="2" stroke-linecap="round" opacity="0.9" />
          </svg>
        {/each}
        <svg
          aria-hidden="true"
          viewBox="0 0 420 420"
          class="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square w-[115cqmin] -translate-x-1/2 -translate-y-1/2 overflow-visible [@media(hover:none)]:hidden">
          <g class="[transform-origin:210px_210px] animate-[ch-kaleido-orbit_38s_linear_infinite] {PAUSED} {PLAY}">
            <path
              d={SPIRAL_D}
              pathLength="100"
              fill="none"
              stroke="var(--color-signature)"
              stroke-width="1.4"
              stroke-linecap="round"
              class="opacity-0 [stroke-dasharray:100] [stroke-dashoffset:100] [transition:stroke-dashoffset_1050ms_var(--ease-drawer)_40ms,opacity_620ms_var(--ease-out)_120ms] group-focus-within/card:opacity-[clamp(0,calc(0.32*max(var(--ch-rest-opacity),0.25)*var(--f6-spiral-gain)),0.85)] group-focus-within/card:[stroke-dashoffset:0] group-hover/card:opacity-[clamp(0,calc(0.32*max(var(--ch-rest-opacity),0.25)*var(--f6-spiral-gain)),0.85)] group-hover/card:[stroke-dashoffset:0]" />
            <path
              d={SPIRAL_D}
              pathLength="100"
              fill="none"
              stroke="var(--color-signature)"
              stroke-width="1.4"
              stroke-linecap="round"
              transform="rotate(180 210 210)"
              class="opacity-0 [stroke-dasharray:100] [stroke-dashoffset:100] [transition:stroke-dashoffset_1050ms_var(--ease-drawer)_40ms,opacity_620ms_var(--ease-out)_120ms] group-focus-within/card:opacity-[clamp(0,calc(0.32*max(var(--ch-rest-opacity),0.25)*var(--f6-spiral-gain)),0.85)] group-focus-within/card:[stroke-dashoffset:0] group-hover/card:opacity-[clamp(0,calc(0.32*max(var(--ch-rest-opacity),0.25)*var(--f6-spiral-gain)),0.85)] group-hover/card:[stroke-dashoffset:0]" />
            <path
              d={SPIRAL_D}
              pathLength="100"
              fill="none"
              stroke="var(--ch-soft-light)"
              stroke-width="1"
              stroke-linecap="round"
              transform="rotate(90 210 210)"
              class="opacity-0 [stroke-dasharray:100] [stroke-dashoffset:100] [transition:stroke-dashoffset_1050ms_var(--ease-drawer)_110ms,opacity_620ms_var(--ease-out)_190ms] group-focus-within/card:opacity-[clamp(0,calc(0.18*max(var(--ch-rest-opacity),0.25)*var(--f6-spiral-gain)),0.65)] group-focus-within/card:[stroke-dashoffset:0] group-hover/card:opacity-[clamp(0,calc(0.18*max(var(--ch-rest-opacity),0.25)*var(--f6-spiral-gain)),0.65)] group-hover/card:[stroke-dashoffset:0]" />
            <path
              d={SPIRAL_D}
              pathLength="100"
              fill="none"
              stroke="var(--ch-soft-light)"
              stroke-width="1"
              stroke-linecap="round"
              transform="rotate(270 210 210)"
              class="opacity-0 [stroke-dasharray:100] [stroke-dashoffset:100] [transition:stroke-dashoffset_1050ms_var(--ease-drawer)_110ms,opacity_620ms_var(--ease-out)_190ms] group-focus-within/card:opacity-[clamp(0,calc(0.18*max(var(--ch-rest-opacity),0.25)*var(--f6-spiral-gain)),0.65)] group-focus-within/card:[stroke-dashoffset:0] group-hover/card:opacity-[clamp(0,calc(0.18*max(var(--ch-rest-opacity),0.25)*var(--f6-spiral-gain)),0.65)] group-hover/card:[stroke-dashoffset:0]" />
            <path
              d={SPIRAL_D}
              pathLength="100"
              fill="none"
              stroke="var(--ch-light)"
              stroke-width="1.8"
              stroke-linecap="round"
              class="opacity-0 [stroke-dasharray:20_130] [stroke-dashoffset:100] group-focus-within/card:animate-[ch-ignite_780ms_cubic-bezier(0.22,1,0.36,1)_forwards] group-hover/card:animate-[ch-ignite_780ms_cubic-bezier(0.22,1,0.36,1)_forwards]" />
            <path
              d={SPIRAL_D}
              pathLength="100"
              fill="none"
              stroke="var(--ch-light)"
              stroke-width="1.8"
              stroke-linecap="round"
              transform="rotate(180 210 210)"
              class="opacity-0 [animation-delay:50ms] [stroke-dasharray:20_130] [stroke-dashoffset:100] group-focus-within/card:animate-[ch-ignite_780ms_cubic-bezier(0.22,1,0.36,1)_forwards] group-hover/card:animate-[ch-ignite_780ms_cubic-bezier(0.22,1,0.36,1)_forwards]" />
            <path
              d={SPIRAL_D}
              pathLength="100"
              fill="none"
              stroke="var(--ch-soft-light)"
              stroke-width="1.2"
              stroke-linecap="round"
              transform="rotate(90 210 210)"
              class="opacity-0 [animation-delay:95ms] [stroke-dasharray:20_130] [stroke-dashoffset:100] group-focus-within/card:animate-[ch-ignite_780ms_cubic-bezier(0.22,1,0.36,1)_forwards] group-hover/card:animate-[ch-ignite_780ms_cubic-bezier(0.22,1,0.36,1)_forwards]" />
          </g>
          <g
            class="[transform-origin:210px_210px] scale-[0.76] opacity-0 [transition:opacity_480ms_var(--ease-out)_150ms,scale_680ms_var(--ease-drawer)_120ms] group-focus-within/card:scale-100 group-focus-within/card:opacity-100 group-hover/card:scale-100 group-hover/card:opacity-100">
            <g class="[transform-origin:210px_210px] animate-[ch-gentle-breathe_5.4s_ease-in-out_infinite] {PAUSED} {PLAY}">
              <circle
                cx="210"
                cy="210"
                r="46"
                stroke-width="1"
                class="fill-[oklch(from_var(--color-chalk)_l_c_h/calc(var(--ch-hover-opacity)*0.62))] stroke-[color-mix(in_oklch,var(--color-signature)_34%,transparent)]" />
              <g transform="translate(210 210) scale(4.3) translate(-12 -12)">
                <path d={FRACTAL_DIAMOND} class="fill-[color-mix(in_oklch,var(--color-signature)_18%,oklch(from_var(--color-black)_l_c_h/0.42))]" />
                <path d={FRACTAL_PATH} fill="none" stroke="var(--ch-light)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
              </g>
            </g>
          </g>
        </svg>
      {/if}

      {#if type === "user"}
        <svg
          aria-hidden="true"
          viewBox="0 0 420 420"
          class="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square w-[115cqmin] -translate-x-1/2 -translate-y-1/2 overflow-visible [@media(hover:none)]:hidden">
          <circle
            cx="210"
            cy="210"
            r="46"
            fill="none"
            stroke="var(--ch-light)"
            stroke-width="1.5"
            class="[transform-origin:210px_210px] opacity-0 group-focus-within/card:animate-[ch-wake-bloom_880ms_var(--ease-drawer)_forwards] group-hover/card:animate-[ch-wake-bloom_880ms_var(--ease-drawer)_forwards]" />
          <circle
            cx="210"
            cy="210"
            r="46"
            fill="none"
            stroke="var(--ch-light)"
            stroke-width="1.5"
            class="[transform-origin:210px_210px] opacity-0 [animation-delay:130ms] group-focus-within/card:animate-[ch-wake-bloom_880ms_var(--ease-drawer)_forwards] group-hover/card:animate-[ch-wake-bloom_880ms_var(--ease-drawer)_forwards]" />
          <circle
            cx="210"
            cy="210"
            r="48"
            fill="none"
            stroke="var(--color-signature)"
            stroke-width="1.25"
            class="[transform-origin:210px_210px] animate-[ch-heartbeat-ripple_4.4s_cubic-bezier(0.22,1,0.36,1)_infinite] opacity-0 {PAUSED} {PLAY}" />
          <circle
            cx="210"
            cy="210"
            r="48"
            fill="none"
            stroke="var(--ch-soft-light)"
            stroke-width="1.25"
            class="[transform-origin:210px_210px] animate-[ch-heartbeat-ripple_4.4s_cubic-bezier(0.22,1,0.36,1)_infinite] opacity-0 [animation-delay:0.55s] {PAUSED} {PLAY}" />
          <circle
            cx="210"
            cy="210"
            r="48"
            fill="none"
            stroke="var(--color-signature)"
            stroke-width="1.25"
            class="[transform-origin:210px_210px] animate-[ch-heartbeat-ripple_4.4s_cubic-bezier(0.22,1,0.36,1)_infinite] opacity-0 [animation-delay:2.2s] {PAUSED} {PLAY}" />
          <g
            class="[transform-origin:210px_210px] scale-[0.7] animate-[ch-aura-breathe_4.4s_ease-in-out_infinite] opacity-0 [transition:opacity_560ms_var(--ease-out)_140ms,scale_720ms_var(--ease-drawer)_120ms] group-focus-within/card:scale-100 group-focus-within/card:opacity-[clamp(0,calc(0.26*max(var(--ch-rest-opacity),0.25)*var(--u1-pulse-gain)),0.65)] group-hover/card:scale-100 group-hover/card:opacity-[clamp(0,calc(0.26*max(var(--ch-rest-opacity),0.25)*var(--u1-pulse-gain)),0.65)] {PAUSED} {PLAY}">
            <g transform="translate(210 210) scale(7.4) translate(-12 -12)">
              <path d={EYE_PATH} fill="none" stroke="var(--ch-soft-light)" stroke-width="0.7" />
            </g>
          </g>
          <g
            class="[transform-origin:210px_210px] scale-x-[0.86] scale-y-[0.18] opacity-0 [transition:opacity_420ms_var(--ease-out)_90ms,scale_640ms_var(--ease-drawer)_70ms] group-focus-within/card:scale-x-100 group-focus-within/card:scale-y-100 group-focus-within/card:opacity-100 group-hover/card:scale-x-100 group-hover/card:scale-y-100 group-hover/card:opacity-100">
            <circle
              cx="210"
              cy="210"
              r="46"
              stroke-width="1"
              class="fill-[oklch(from_var(--color-chalk)_l_c_h/calc(var(--ch-hover-opacity)*0.62))] stroke-[color-mix(in_oklch,var(--color-signature)_36%,transparent)]" />
            <g transform="translate(210 210) scale(4.2) translate(-12 -12)">
              <g class="[transform-origin:12px_12px] animate-[ch-natural-blink_5.6s_ease-in-out_infinite] {PAUSED} {PLAY}">
                <path d={EYE_PATH} class="fill-[color-mix(in_oklch,var(--color-signature)_18%,oklch(from_var(--color-black)_l_c_h/0.44))]" />
                <path d={EYE_PATH} fill="none" stroke="var(--ch-light)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
                <g class="[transform:translate(var(--ch-ux,0px),var(--ch-uy,0px))] transition-transform duration-[120ms] ease-[cubic-bezier(0.22,1,0.36,1)]">
                  <path d={PUPIL_PATH} stroke="var(--ch-light)" stroke-width="1.3" class="fill-[color-mix(in_oklch,var(--color-signature)_32%,transparent)]" />
                  <circle cx="12" cy="12" r="0.55" fill="var(--ch-light)" />
                </g>
              </g>
            </g>
          </g>
        </svg>
      {/if}
    {/if}

    <div class="pointer-events-none absolute inset-0 z-20 flex items-start justify-end p-tight">
      {#each actions as action (action.label)}
        <span
          class="pointer-events-auto flex min-h-11 min-w-11 -translate-y-1 items-center justify-center rounded-tight border border-signature/40 bg-[oklch(from_var(--color-chalk)_l_c_h/0.55)] px-tight opacity-0 shadow-standard backdrop-blur-[var(--ch-glass-blur)] transition duration-standard ease-out group-focus-within/card:translate-y-0 group-focus-within/card:opacity-100 group-hover/card:translate-y-0 group-hover/card:opacity-100 motion-reduce:transition-none motion-reduce:group-hover/card:translate-y-0 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100">
          <Button
            variant="invisible"
            size="small"
            class="touch-target-coarse text-frisk"
            aria-label={action.label}
            onclick={(e) => {
              e.stopPropagation();
              action.handler?.();
            }}>
            <Icon name={action.icon ?? "user"} class="size-4" />
            <span>{action.label}</span>
          </Button>
        </span>
      {/each}
    </div>
  </div>
{/if}
