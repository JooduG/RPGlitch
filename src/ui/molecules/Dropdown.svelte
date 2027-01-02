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
  import { scale } from "svelte/transition";

  let {
    value = $bindable(),
    items = [],
    label = "Select Option",
    id = undefined,
    disabled = false,
    match_width = false,
    dropdown_width = undefined,
    align = "start",
    variant = "default",
    class: className = "",
    trigger_style = "",
    trigger_content = undefined,
    onchange = undefined,
    searchable = undefined,
  } = $props();

  let open = $state(false);
  let search_query = $state("");
  let search_input_el = $state(null);

  function focus_search_input() {
    search_input_el?.focus();
  }

  $effect(() => {
    if (!open || !is_searchable || !search_input_el) return;
    const frame_id = requestAnimationFrame(focus_search_input);
    return () => cancelAnimationFrame(frame_id);
  });

  function handle_trigger_keydown(e) {
    if (e.isComposing) return;
    if (open && can_clear && (e.key === "Backspace" || e.key === "Delete")) {
      e.preventDefault();
      e.stopPropagation();
      handle_clear_click();
      return;
    }
    if (!open || !is_searchable) return;
    const is_printable = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!is_printable) return;
    e.preventDefault();
    e.stopPropagation();
    search_query += e.key;
    focus_search_input();
  }

  const selected_item = $derived(items.find((item) => item.value === value));
  const has_portraits = $derived(items.some((i) => Boolean(i.portrait)));
  const default_item = $derived(items.find((item) => item.value === "default" || item.tag === "DEFAULT"));
  const base_items = $derived(default_item ? items.filter((item) => item.value !== default_item.value) : items);
  const is_searchable = $derived(searchable ?? base_items.length > 12);
  const display_selected_item = $derived(selected_item && selected_item !== default_item ? selected_item : null);
  const show_trigger_portrait = $derived(Boolean(!trigger_content && variant === "default" && has_portraits && display_selected_item));
  const can_clear = $derived(Boolean(default_item && value != null && value !== default_item.value));

  const filtered_items = $derived.by(() => {
    const query = search_query.trim().toLowerCase();
    if (!is_searchable || !query) return base_items;
    return base_items.filter((item) => `${item.label} ${item.region ?? ""} ${item.tag ?? ""}`.toLowerCase().includes(query));
  });

  function preload_portraits() {
    if (typeof Image === "undefined") return;
    for (const item of items) {
      const url = item?.portrait;
      if (!url || preloaded_portraits.has(url)) continue;
      preloaded_portraits.add(url);
      const img = new Image();
      img.src = url;
    }
  }

  function handle_clear_click() {
    if (!default_item) return;
    value = default_item.value;
    onchange?.(default_item.value);
    search_query = "";
    open = false;
  }

  function handle_search_keydown(e) {
    if (e.isComposing) return;
    const is_printable = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
    const is_edit_key = ["Backspace", "Delete", "Home", "End", "ArrowLeft", "ArrowRight", "Space"].includes(e.key);
    if (is_printable || is_edit_key) {
      e.stopPropagation();
      return;
    }
    if (e.key === "Escape" && search_query) {
      e.preventDefault();
      e.stopPropagation();
      search_query = "";
    }
  }
</script>

<Select.Root
  type="single"
  bind:value
  bind:open
  onValueChange={(next_value) => onchange?.(next_value)}
  onOpenChange={(is_open) => {
    if (is_open) {
      preload_portraits();
    } else {
      search_query = "";
    }
  }}
  {disabled}>
  <Select.Trigger
    {id}
    onpointerenter={preload_portraits}
    onfocus={preload_portraits}
    onclick={() => {
      if (open && is_searchable) requestAnimationFrame(focus_search_input);
    }}
    onkeydown={handle_trigger_keydown}
    class={[
      variant === "default" &&
        "group/trigger inline-flex min-h-12 w-full cursor-pointer items-center justify-between overflow-hidden rounded-tight bg-signature text-left text-white transition-[background-color,color,box-shadow,transform,filter,border-color] duration-fast ease-out hover:brightness-125 focus-visible:outline focus-visible:outline-offset-1 focus-visible:outline-white active:scale-sink disabled:pointer-events-none disabled:opacity-30 disabled:grayscale data-[state=open]:brightness-110",
      variant === "default" && (show_trigger_portrait ? "p-0 pr-standard" : "gap-tight px-standard py-tight"),
      className,
    ]}
    style={trigger_style}
    aria-label={label}>
    {#if trigger_content}
      {@render trigger_content({ selected_item, label })}
    {:else}
      {#if show_trigger_portrait}
        <div class="size-12 shrink-0 overflow-hidden">
          <Avatar src={display_selected_item.portrait} alt={display_selected_item.label} />
        </div>
      {/if}
      <span class={["flex-1 truncate type-interact", show_trigger_portrait && "px-3"]}>
        {display_selected_item ? display_selected_item.label : label}
        {#if display_selected_item && (display_selected_item.region || display_selected_item.tag)}
          <span class="opacity-50"> - {display_selected_item.region || display_selected_item.tag}</span>
        {/if}
      </span>
      <Icon
        name="chevron_down"
        class="size-4 shrink-0 opacity-60 transition-transform duration-fast ease-in-out group-data-[state=open]/trigger:rotate-180 group-data-[state=open]/trigger:opacity-100" />
    {/if}
  </Select.Trigger>

  <Select.Portal>
    <Select.Content
      side="top"
      avoidCollisions={false}
      sideOffset={8}
      {align}
      onOpenAutoFocus={(e) => {
        if (is_searchable) e.preventDefault();
      }}>
      {#snippet child({ wrapperProps, props })}
        <div {...wrapperProps} style:z-index="calc(var(--z-index-modal) + 1)">
          <div
            {...props}
            data-dropdown-menu
            class={[
              "flex flex-col overflow-hidden rounded-tight bg-frozen/30 shadow-ambient backdrop-blur-mist",
              dropdown_width ? dropdown_width
              : match_width ? "w-(--bits-select-anchor-width)"
              : "w-[calc(var(--bits-select-anchor-width)+3.5rem)]",
            ]}
            transition:scale={{ duration: motion.is_reduced ? 0 : 150, start: 0.95, opacity: 0 }}>
            {#if is_searchable}
              <div class="flex shrink-0 items-stretch bg-white/5">
                <input
                  type="text"
                  bind:this={search_input_el}
                  bind:value={search_query}
                  onkeydown={handle_search_keydown}
                  data-dropdown-search-input="true"
                  placeholder="Search options"
                  aria-label="Filter options"
                  class="min-w-0 flex-1 px-3 py-2 text-standard text-white" />
                {#if can_clear}
                  <button
                    type="button"
                    onclick={handle_clear_click}
                    {@attach tooltip({ text: `Clear ${label}`, placement: "left" })}
                    class="shrink-0 cursor-pointer px-3 type-interact text-white/70 transition-colors duration-fast ease-out hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-white">
                    Clear
                  </button>
                {/if}
              </div>
            {/if}
            <Select.Viewport class="scrollbar-none overflow-y-auto p-0 [&::-webkit-scrollbar]:hidden" style="max-height: min(70dvh, calc(8 * 3.25rem));">
              {#each filtered_items as item (item.value)}
                {const show_row_clear = $derived(!is_searchable && can_clear && item.value === value)}
                <div class={["flex w-full items-stretch", show_row_clear && "bg-white/15"]}>
                  <Select.Item
                    class={[
                      "flex min-w-0 flex-1 cursor-pointer items-center bg-transparent text-left text-frisk transition-[background-color,color,box-shadow,transform,filter,border-color] duration-fast ease-out outline-none select-none hover:bg-white/10 focus:outline-none active:scale-sink aria-selected:bg-white/10 data-disabled:pointer-events-none data-disabled:opacity-30 data-disabled:grayscale data-highlighted:bg-white/10 data-highlighted:text-white",
                      !show_row_clear && "data-[selected=true]:bg-white/15 data-[state=checked]:bg-white/15",
                      has_portraits ? "min-h-10 p-0" : "gap-standard px-3 py-tight",
                    ]}
                    value={item.value}
                    label={item.label}
                    disabled={item.disabled}>
                    <div
                      {@attach tooltip(item.tooltip ? { text: item.tooltip, placement: "left" } : undefined)}
                      class={["flex min-w-0 flex-1 items-center", has_portraits ? "min-h-10" : "gap-standard"]}>
                      {#if has_portraits}
                        <div class="size-10 shrink-0 overflow-hidden">
                          <Avatar src={item.portrait} alt={item.label} />
                        </div>
                      {/if}
                      <span class={["flex-1 truncate type-interact", has_portraits && "px-3 py-tight"]}>
                        {item.label}
                        {#if item.region || item.tag}
                          <span class="opacity-50"> - {item.region || item.tag}</span>
                        {/if}
                      </span>
                    </div>
                  </Select.Item>
                  {#if show_row_clear}
                    <button
                      type="button"
                      onclick={handle_clear_click}
                      {@attach tooltip({ text: `Clear ${label}`, placement: "left" })}
                      class="shrink-0 cursor-pointer px-3 type-interact text-white/70 transition-colors duration-fast ease-out hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-white">
                      Clear
                    </button>
                  {/if}
                </div>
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
