<script>
  /**
   * @file src/ui/atoms/Avatar.svelte
   * Pure avatar image renderer with blurred contain backdrop and error/no-media initials fallback.
   */
  import { compute_initials } from "@utils";

  let {
    src = null,
    alt = "",
    initials = undefined,
    signature_color = "var(--color-gunmetal)",
    flipped = false,
    contain = false,
    landscape = false,
    class: className = "",
    ...rest
  } = $props();

  let has_error = $state(false);
  const has_media = $derived(Boolean(src));
  const resolved_initials = $derived(initials ?? compute_initials(alt));

  $effect(() => {
    void src;
    has_error = false;
  });
</script>

<div
  class={["@container-size relative isolate flex h-full w-full items-center justify-center overflow-hidden", className]}
  style={`--color-signature: ${signature_color};`}
  {...rest}>
  {#if !has_media || has_error}
    <!-- ignore-next-line -->
    <div
      data-card-text
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 z-0 flex h-full w-full items-center justify-center bg-signature p-0 text-center font-heading text-[clamp(0.6rem,60cqi,6rem)] font-bold text-nowrap text-white uppercase opacity-95 filter-[drop-shadow(0_8px_16px_oklch(from_var(--color-signature)_l_c_h/0.6))] select-none [text-shadow:var(--spacing-pixel)_var(--spacing-pixel)_0_var(--color-black),calc(-1*var(--spacing-pixel))_var(--spacing-pixel)_0_var(--color-black),var(--spacing-pixel)_calc(-1*var(--spacing-pixel))_0_var(--color-black),calc(-1*var(--spacing-pixel))_calc(-1*var(--spacing-pixel))_0_var(--color-black),0_0_calc(var(--spacing-unit)*2)_var(--color-signature,var(--color-frozen)),0_0_calc(var(--spacing-unit)*6)_oklch(from_var(--color-signature,var(--color-frozen))_l_c_h/0.6)]">
      {resolved_initials}
    </div>
  {:else}
    {#if contain}
      <img
        {src}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        class="pointer-events-none absolute inset-0 z-0 block h-full w-full scale-125 object-cover opacity-45 blur-mist saturate-200 select-none" />
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,var(--color-signature)_0%,transparent_70%)] opacity-25">
      </div>
    {/if}

    <img
      {src}
      {alt}
      loading="lazy"
      decoding="async"
      onerror={() => (has_error = true)}
      class={[
        "pointer-events-none z-10 block select-none",
        contain ?
          ["relative", landscape ? "h-auto max-h-none w-auto max-w-full" : "h-auto max-h-full w-auto max-w-none"]
        : "absolute inset-0 h-full w-full object-cover",
        flipped && "-scale-x-100",
      ]} />
  {/if}
</div>
