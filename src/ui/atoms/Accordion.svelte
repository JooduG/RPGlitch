<script>
  /**
   * @file src/ui/atoms/Accordion.svelte
   * Collapsible section atom with ARIA support via bits-ui Collapsible.
   */
  import { Collapsible } from "bits-ui";

  let { label = "", open = $bindable(false), json = undefined, class: className = "", content_class = "", children = undefined } = $props();
  const json_text = $derived(open && json !== undefined ? (JSON.stringify(json, null, 2) ?? "") : "");
</script>

<Collapsible.Root bind:open class={["w-full", className]}>
  <Collapsible.Trigger
    class="group flex w-full cursor-pointer items-center justify-between py-tight text-left text-frisk/60 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-40">
    <span class="type-uppercase-label">{label}</span>
    <span class={["type-data opacity-50 transition-transform", open && "rotate-180"]}>▼</span>
  </Collapsible.Trigger>
  <Collapsible.Content forceMount>
    {#snippet child({ props })}
      <div
        {...props}
        inert={!open}
        class={[
          "grid min-h-0 w-full overflow-hidden transition-[grid-template-rows] duration-standard ease-in-out",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        ]}>
        <div class="min-h-0 overflow-hidden">
          <div class={["pt-tight pb-standard", content_class]}>
            {#if json !== undefined}
              <div class="terminal-box max-h-60 overflow-y-auto bg-black/10 p-standard">
                <pre class="m-0 type-data whitespace-pre-wrap">{json_text}</pre>
              </div>
            {:else}
              {@render children?.()}
            {/if}
          </div>
        </div>
      </div>
    {/snippet}
  </Collapsible.Content>
</Collapsible.Root>
