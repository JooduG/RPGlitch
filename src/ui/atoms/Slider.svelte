<script>
  /**
   * @file src/ui/atoms/Slider.svelte
   * Range slider atom wrapping bits-ui Slider with min-anchored gradient fill track.
   */
  import { clamp } from "@utils";
  import { Slider } from "bits-ui";

  let { value = $bindable(1.0), min = 0, max = 2.0, step = 0.1, onchange = undefined } = $props();

  const span = $derived(max - min);
  const val_pct = $derived(span > 0 ? clamp(((value - min) / span) * 100, 0, 100) : 0);

  const to_track_css = (pct) =>
    pct === 0 ? "0px"
    : pct === 100 ? "100%"
    : `calc(${pct} * (100% - 16px) / 100 + 8px)`;
  const fill_end_css = $derived(to_track_css(val_pct));
</script>

<div
  class="group/slider relative flex w-full cursor-pointer flex-col justify-center gap-tight"
  style="--state-fill-start: 0px; --state-fill-end: {fill_end_css};"
  data-testid="generic-slider"
  role="group">
  <Slider.Root
    type="single"
    {value}
    onValueChange={(new_value) => {
      value = new_value;
      onchange?.(new_value);
    }}
    {min}
    {max}
    {step}>
    {#snippet child({ props })}
      <div {...props} class="relative flex h-4 w-full cursor-pointer touch-none items-center select-none">
        <span
          class="relative h-1 w-full rounded-full border-none bg-[linear-gradient(to_right,oklch(from_var(--color-chalk)_l_c_h/var(--opacity-muted))_0%,oklch(from_var(--color-chalk)_l_c_h/var(--opacity-muted))_var(--state-fill-start),var(--color-signature)_var(--state-fill-start),var(--color-signature)_var(--state-fill-end),oklch(from_var(--color-chalk)_l_c_h/var(--opacity-muted))_var(--state-fill-end),oklch(from_var(--color-chalk)_l_c_h/var(--opacity-muted))_100%)] inset-shadow-standard transition-[filter] duration-standard ease-in-out group-hover/slider:brightness-125"
        ></span>
        <Slider.Thumb index={0}>
          {#snippet child({ props: thumbProps })}
            <span
              {...thumbProps}
              class={[
                "absolute top-0 size-4 scale-100 cursor-grab rounded-full border-none transition-[scale,filter,background-color,box-shadow] duration-standard ease-in-out active:cursor-grabbing",
                [value > min ? "bg-white" : "bg-frisk", "shadow-whisper active:scale-pulse"],
              ]}>
            </span>
          {/snippet}
        </Slider.Thumb>
      </div>
    {/snippet}
  </Slider.Root>
</div>
