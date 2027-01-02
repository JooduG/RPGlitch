<script>
  /**
   * @file src/ui/molecules/MacroText.svelte
   * Renders prose with resolved `@HANDLE` handles colored by signature hue and interactive hover previews.
   */
  import { hide_tooltip, tooltip } from "@atoms";
  import { get_signature_color, resolve_display_macro_segments } from "@utils";

  let { text = "", owner = null, entities = {}, segment = null, on_select = null } = $props();

  const segments = $derived(segment ? [segment] : resolve_display_macro_segments(String(text ?? ""), entities, { owner }));
  const color_of = (seg) => (seg.entity ? get_signature_color(seg.entity, "var(--color-frozen)") : "var(--color-frozen)");
</script>

{#each segments as seg, i (i)}
  {#if seg.macro}
    {#if seg.entity}
      {#if typeof on_select === "function"}
        <button
          type="button"
          {@attach tooltip({ preview: { entity: seg.entity }, text: seg.entity.name || seg.text })}
          onclick={(e) => {
            e.stopPropagation();
            hide_tooltip();
            on_select(seg.entity);
          }}
          class="pointer-events-auto inline cursor-pointer type-data font-bold hover:underline focus-visible:outline focus-visible:outline-offset-1 focus-visible:outline-white"
          style:color={color_of(seg)}>
          {seg.text}
        </button>
      {:else}
        <span {@attach tooltip({ preview: { entity: seg.entity }, text: seg.entity.name || seg.text })} class="inline type-data" style:color={color_of(seg)}>
          {seg.text}
        </span>
      {/if}
    {:else}
      <span class={seg.text.startsWith("@") ? "type-data font-bold" : undefined} style:color={color_of(seg)}>{seg.text}</span>
    {/if}
  {:else}
    {seg.text}
  {/if}
{/each}
