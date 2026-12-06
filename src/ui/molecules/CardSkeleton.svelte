<script>
  /**
   * @file src/ui/molecules/CardSkeleton.svelte
   * Glassmorphic loading placeholder card with shimmer sweep.
   */
  import { Shimmer } from "@atoms";

  let { color = "oklch(from var(--color-white) l c h / 0.4)", class: className = "" } = $props();
</script>

<div
  class={[
    "relative isolate h-full min-h-50 w-full overflow-hidden rounded-tight border border-solid border-white/10 bg-chalk/40 backdrop-blur-haze",
    className,
  ]}>
  <Shimmer {color} />
</div>
