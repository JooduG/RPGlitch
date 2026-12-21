<script>
  /**
   * @file src/ui/molecules/FeedShell.svelte
   * Shared feed-row chassis for ChatBubble and DevBubble: outer alignment
   * row plus glass panel. Callers supply width/radius/transitions via
   * panel_class, extra panel attributes via rest props, and optional
   * leading/trailing/header snippets around the body children.
   */

  /**
   * @typedef {Object} Props
   * @property {string} signature_color
   * @property {string} [panel_class]
   * @property {string} [outer_class]
   * @property {string} [test_id]
   * @property {import("svelte").Snippet} [leading]
   * @property {import("svelte").Snippet} [trailing]
   * @property {import("svelte").Snippet} [header]
   * @property {import("svelte").Snippet} children
   */

  /** @type {Props} */
  let {
    signature_color,
    panel_class = "",
    outer_class = "",
    test_id = undefined,
    leading = undefined,
    trailing = undefined,
    header = undefined,
    children,
    ...rest
  } = $props();
</script>

<div class={["relative flex w-full p-standard transition duration-fast", outer_class]} data-testid={test_id}>
  {#if leading}{@render leading()}{/if}
  <div class={["group glass-panel relative flex min-w-0 flex-col", panel_class]} style:--color-signature={signature_color} {...rest}>
    {#if header}{@render header()}{/if}
    {@render children()}
  </div>
  {#if trailing}{@render trailing()}{/if}
</div>
