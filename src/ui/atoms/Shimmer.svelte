<!-- src/ui/atoms/Shimmer.svelte -->
<script>
  let { color = "var(--color-dev)", class: className = "" } = $props();
</script>

<div
  data-shimmer-sweep
  aria-hidden="true"
  class={["pointer-events-none absolute inset-0 z-30 animate-shimmer-sweep rounded-[inherit] opacity-20 motion-reduce:animate-none", className]}
  style="
    --shimmer-color: {color};

    background: linear-gradient(
      115deg,
      transparent 35%,
      color-mix(in oklch, var(--shimmer-color) 30%, transparent) 48%,
      color-mix(in oklch, var(--shimmer-color) 45%, white) 50%,
      color-mix(in oklch, var(--shimmer-color) 30%, transparent) 52%,
      transparent 65%
    );
    background-size: 250% 100%;
  ">
</div>
