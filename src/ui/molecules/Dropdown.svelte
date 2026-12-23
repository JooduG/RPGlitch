<script module>
  const preloaded_portraits = new Set();
</script>

<script>
  /**
   * @file src/ui/molecules/Dropdown.svelte
   * Dropdown select molecule wrapping bits-ui Select and @atoms.
   */
  import { Avatar, Icon, tooltip } from "@atoms";
  import { motion } from "@media";
  import { Select } from "bits-ui";
  import { onDestroy, onMount } from "svelte";
  import { scale } from "svelte/transition";

  let {
    value = $bindable(),
    items = [],
    label = "Select Option",
    id = undefined,
    disabled = false,
    matchWidth = false,
    dropdownWidth = undefined,
    align = "start",
    variant = "default",
    class: className = "",
    trigger_style = "",
    trigger_content = undefined,
    onchange = undefined,
    searchable = undefined,
  } = $props();

  const selected_item = $derived(items.find((item) => item.value === value));
  const has_portraits = $derived(items.some((i) => Boolean(i.portrait)));

  $effect(() => {
    if (typeof Image === "undefined") return;
    for (const item of items) {
      const url = item?.portrait;
      if (!url || preloaded_portraits.has(url)) continue;
      preloaded_portraits.add(url);
      const img = new Image();
      img.src = url;
    }
  });

  let search_query = $state("");

  const is_searchable = $derived(searchable ?? items.length > 12);
  const filtered_items = $derived(
    is_searchable && search_query.trim() ?
      items.filter((item) => `${item.label} ${item.region ?? ""} ${item.tag ?? ""}`.toLowerCase().includes(search_query.trim().toLowerCase()))
    : items,
  );

  function handle_search_keydown(e) {
    if (e.key.length === 1) e.stopPropagation();
    if (e.key === "Escape" && search_query) {
      e.stopPropagation();
      search_query = "";
    }
  }

  // bits-ui Select handles keydown in capture phase (typeahead), so an
  // input-level bubble handler never sees printable keys first. Guard at
  // window capture, scoped to the search input only.
  function handle_search_keydown_capture(e) {
    if (!(e.target instanceof HTMLInputElement) || !("dropdownSearchInput" in e.target.dataset)) return;
    if (e.key.length === 1) {
      e.stopPropagation();
      e.stopImmediatePropagation();
    } else if (e.key === "Escape" && search_query) {
      e.stopPropagation();
      e.stopImmediatePropagation();
      search_query = "";
    }
  }

  onMount(() => {
    window.addEventListener("keydown", handle_search_keydown_capture, true);
  });

  onDestroy(() => {
    window.removeEventListener("keydown", handle_search_keydown_capture, true);
  });

  function search_input_mount(node) {
    search_query = "";
    const raf = requestAnimationFrame(() => node.focus());
    return {
      destroy() {
        cancelAnimationFrame(raf);
      },
    };
  }
</script>

<Select.Root
  type="single"
  bind:value
  onValueChange={(value) => onchange?.(value)}
  onOpenChange={(open) => {
    if (!open) search_query = "";
  }}
  {disabled}>
  <Select.Trigger
    {id}
    class={[
      variant === "default" &&
        "group/trigger inline-flex min-h-12 w-full cursor-pointer items-center justify-between gap-tight rounded-tight border border-solid border-transparent bg-signature px-standard py-tight text-left type-interact text-white transition-[background-color,color,box-shadow,transform,filter,border-color] duration-fast ease-out hover:brightness-125 focus-visible:outline focus-visible:outline-offset-1 focus-visible:outline-white active:scale-sink disabled:pointer-events-none disabled:opacity-30 disabled:grayscale data-[state=open]:brightness-110",
      className,
    ]}
    style={trigger_style}
    aria-label={label}>
    {#if trigger_content}
      {@render trigger_content({ selected_item, label })}
    {:else}
      {#if selected_item?.portrait}
        <div class="size-6 shrink-0 overflow-hidden rounded-sharp shadow-whisper">
          <Avatar src={selected_item.portrait} alt={selected_item.label} />
        </div>
      {/if}
      <span class="flex-1 truncate">
        {selected_item ? selected_item.label : label}
        {#if selected_item && (selected_item.region || selected_item.tag)}
          <span class="opacity-50"> - {selected_item.region || selected_item.tag}</span>
        {/if}
      </span>
      <Icon
        name="chevron_down"
        class="size-4 shrink-0 opacity-60 transition-transform duration-fast ease-in-out group-data-[state=open]/trigger:rotate-180 group-data-[state=open]/trigger:opacity-100" />
    {/if}
  </Select.Trigger>

  <Select.Portal>
    <Select.Content sideOffset={8} {align}>
      {#snippet child({ wrapperProps, props })}
        <div {...wrapperProps} style:z-index="calc(var(--z-index-modal) + 1)">
          <div
            {...props}
            data-dropdown-menu
            class={[
              "flex flex-col overflow-hidden rounded-tight border border-solid border-white/10 bg-frozen/30 shadow-ambient backdrop-blur-mist",
              dropdownWidth ? dropdownWidth
              : matchWidth ? "w-(--bits-select-anchor-width)"
              : "w-[calc(var(--bits-select-anchor-width)+3.5rem)]",
            ]}
            transition:scale={{ duration: motion.is_reduced ? 0 : 150, start: 0.95, opacity: 0 }}>
            {#if is_searchable}
              <div class="shrink-0 px-tight pt-tight">
                <input
                  type="text"
                  bind:value={search_query}
                  onkeydown={handle_search_keydown}
                  use:search_input_mount
                  data-dropdown-search-input="true"
                  placeholder="Search options"
                  aria-label="Filter options"
                  class="w-full rounded-tight border border-white/10 bg-white/5 px-standard py-2 type-interact text-white outline-none placeholder:text-white/40 focus-visible:outline focus-visible:outline-white" />
              </div>
            {/if}
            <Select.Viewport class="scrollbar-none overflow-y-auto p-0 [&::-webkit-scrollbar]:hidden" style="max-height: min(70dvh, calc(8 * 3.25rem));">
              {#each filtered_items as item (item.value)}
                <Select.Item
                  class="flex w-full cursor-pointer items-center justify-between gap-standard bg-transparent px-3 py-tight text-left type-interact text-frisk transition-[background-color,color,box-shadow,transform,filter,border-color] duration-fast ease-out outline-none select-none hover:bg-white/10 focus:outline-none active:scale-sink aria-selected:bg-white/10 data-disabled:pointer-events-none data-disabled:opacity-30 data-disabled:grayscale data-highlighted:bg-white/10 data-highlighted:text-white data-[selected=true]:bg-white/15 data-[state=checked]:bg-white/15"
                  value={item.value}
                  label={item.label}
                  disabled={item.disabled}>
                  {#if item.portrait || (has_portraits && item.tag !== "DEFAULT")}
                    <div class="size-6 shrink-0 overflow-hidden rounded-sharp shadow-whisper">
                      <Avatar src={item.portrait} alt={item.label} />
                    </div>
                  {/if}
                  <span use:tooltip={item.tooltip ? { text: item.tooltip, placement: "left" } : undefined} class="flex-1 truncate">
                    {item.label}
                    {#if item.region || item.tag}
                      <span class="opacity-50"> - {item.region || item.tag}</span>
                    {/if}
                  </span>
                </Select.Item>
              {/each}
              {#if is_searchable && filtered_items.length === 0}
                <div class="px-standard py-tight type-interact text-white/50">No matching options</div>
              {/if}
            </Select.Viewport>
          </div>
        </div>
      {/snippet}
    </Select.Content>
  </Select.Portal>
</Select.Root>
