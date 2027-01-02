<script>
  import { NARRATIVE_STYLES, VISUAL_STYLES } from "@definitions";
  import { item_in } from "@media";
  import { CardSkeleton, Dropdown, StoryboardTitle } from "@molecules";
  import { CardHand, EntityCard } from "@organisms";
  import { app } from "@state";
  import { get_signature_color, pick_random, resolve_style_entry, to_style_dropdown_items } from "@utils";
  import { storyboard } from "./Storyboard.svelte.js";

  const PREFIXES = {
    STANDARD: ["The Story of", "The Adventures of", "The Tale of", "The Legend of", "The Saga of", "Chronicles of", "The Journey of"],
    FRACTAL: ["Adventures in", "Tales from", "The Fractal of", "Journey to"],
  };

  /** @type {Array<{ type: "ai" | "fractal" | "user"; role_label: string; grid_class: string; extra_class?: string }>} */
  const SLOTS = [
    {
      type: "ai",
      role_label: "AI Character",
      grid_class: "col-start-1 col-end-7 row-start-6 row-end-12 md:col-start-2 md:col-end-4 md:row-start-3 md:row-end-11",
    },
    {
      type: "fractal",
      role_label: "Fractal",
      grid_class: "col-start-1 col-end-13 row-start-3 row-end-6 md:col-start-4 md:col-end-10 md:row-start-3 md:row-end-11",
      extra_class: "pointer-events-none",
    },
    {
      type: "user",
      role_label: "User Persona",
      grid_class: "col-start-7 col-end-13 row-start-6 row-end-12 md:col-start-10 md:col-end-12 md:row-start-3 md:row-end-11",
    },
  ];

  const custom_title = $derived(app.custom_story_title);
  const is_custom = $derived(Boolean(app.custom_story_title.trim()));

  const STYLE_PICKERS = [
    {
      id: "story-narrative-style",
      label: "Select Narrative Style",
      role_label: "Narrative Style",
      icon: "book",
      registry: NARRATIVE_STYLES,
      items: to_style_dropdown_items(NARRATIVE_STYLES, "default"),
      get: () => app.selected_narrative_style,
      set: (value) => (app.selected_narrative_style = value),
    },
    {
      id: "story-visual-style",
      label: "Select Visual Style",
      role_label: "Visual Style",
      icon: "paintbrush",
      registry: VISUAL_STYLES,
      items: to_style_dropdown_items(VISUAL_STYLES, "default"),
      get: () => app.selected_visual_style,
      set: (value) => (app.selected_visual_style = value),
    },
  ];

  const rolled_prefixes = $derived.by(() => {
    void app.card_hand.regenerate_count;
    return { standard: pick_random(PREFIXES.STANDARD), fractal: pick_random(PREFIXES.FRACTAL) };
  });

  const title_parts = $derived.by(() => {
    if (is_custom && custom_title) return [{ text: custom_title }];

    const { selected_ai: ai, selected_user: user, selected_fractal: fractal } = app;
    if (!ai && !user && !fractal) return [{ text: "Your story begins here..." }];

    if (!ai && !user) {
      return [{ text: `${rolled_prefixes.fractal} ` }, { text: fractal.name, color: get_signature_color(fractal) }];
    }

    /** @type {Array<{ text: string; color?: string }>} */
    const parts = [{ text: `${rolled_prefixes.standard} ` }];
    const lead = ai || user;
    parts.push({ text: lead.name, color: get_signature_color(lead) });

    if (ai && user && ai.id !== user.id) {
      parts.push({ text: " & " }, { text: user.name, color: get_signature_color(user) });
    }
    if (fractal) {
      parts.push({ text: " in " }, { text: fractal.name, color: get_signature_color(fractal) });
    }
    return parts;
  });

  $effect(() => {
    app.story_title = title_parts
      .map((p) => p.text)
      .join("")
      .trim();
    app.story_title_parts = title_parts.map((p) => ({ ...p }));
  });

  function get_slot_entity(type) {
    // Storyboard slots render the next-story draft ONLY. The active story's
    // entities live in storymode; showing them here made deployed entities look
    // like they were still waiting to be picked.
    if (type === "ai") return app.selected_ai;
    if (type === "fractal") return app.selected_fractal;
    return app.selected_user;
  }
</script>

{#if app.entities_loaded}
  <div
    role="banner"
    in:item_in={{ duration: 300 }}
    class="@container pointer-events-none z-sticky col-start-1 col-end-13 row-start-1 row-end-3 flex items-center justify-center self-end md:col-start-1 md:col-end-13 md:row-start-1 md:row-end-4 md:items-stretch md:pb-[calc(var(--spacing-grid-row-unit)*0.5)]">
    <StoryboardTitle
      editable={true}
      {is_custom}
      {custom_title}
      parts={title_parts}
      oninput={(text) => {
        app.custom_story_title = text;
      }}
      onreset={() => {
        app.custom_story_title = "";
        app.card_hand.regenerate_count++;
      }} />
  </div>
{/if}

{#each SLOTS as slot (slot.type)}
  {const entity = $derived(get_slot_entity(slot.type))}
  <div
    data-slot-type={app.entities_loaded ? slot.type : undefined}
    class={["relative z-10 flex h-full min-h-0 items-center justify-center", slot.extra_class, slot.grid_class]}>
    {#if !app.entities_loaded}
      <CardSkeleton />
    {:else}
      <div class="contents" in:item_in={{ duration: 300 }}>
        <EntityCard
          variant="slot"
          type={slot.type}
          {entity}
          role_label={slot.role_label}
          onclick={() => {
            storyboard.clear_error();
            if (entity) {
              storyboard.pick_up_slot(slot.type);
            } else {
              app.card_hand.type = slot.type;
              app.card_hand.open = true;
            }
          }} />
      </div>
    {/if}
  </div>
{/each}

{#if app.entities_loaded}
  <div
    class="pointer-events-none z-20 col-start-1 col-end-13 row-start-12 flex items-center justify-center gap-tight md:col-start-4 md:col-end-10 md:row-start-9 md:row-end-11 md:gap-standard">
    {#each STYLE_PICKERS as picker (picker.id)}
      <Dropdown
        id={picker.id}
        value={picker.get() ?? "default"}
        items={picker.items}
        label={picker.label}
        match_width={false}
        dropdown_width="w-80"
        align="center"
        variant="bare"
        class="group/trigger pointer-events-auto block cursor-pointer p-0 outline-none focus-visible:rounded-standard focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-disabled:cursor-default"
        trigger_style="min-width: var(--spacing-grid-row-unit); min-height: var(--spacing-grid-row-unit); aspect-ratio: 1 / 1;"
        onchange={(value) => picker.set(typeof value === "string" && value !== "default" ? value : null)}>
        {#snippet trigger_content()}
          {const active_style = $derived(resolve_style_entry(picker.get(), picker.registry))}
          <div class="pointer-events-auto aspect-square size-full">
            <EntityCard
              variant="badge"
              role_label={picker.role_label}
              icon={picker.icon}
              entity={active_style.id !== "default" ? { name: active_style.name, profile_picture: active_style.portrait } : null} />
          </div>
        {/snippet}
      </Dropdown>
    {/each}
  </div>

  {#if storyboard.begin_error}
    <div
      role="alert"
      in:item_in={{ duration: 200 }}
      class="pointer-events-auto fixed bottom-[calc(var(--spacing-grid-row-unit)*1.25)] left-1/2 z-toast -translate-x-1/2 rounded-standard border border-red/40 bg-chalk/90 px-standard py-tight text-center type-data text-red shadow-standard backdrop-blur-haze">
      {storyboard.begin_error}
    </div>
  {/if}

  <CardHand is_open={app.card_hand.open} card_hand_type={app.card_hand.type} />
{/if}
