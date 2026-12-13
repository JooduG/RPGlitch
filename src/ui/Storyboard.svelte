<script>
  import { Avatar, tooltip } from "@atoms";
  import { NARRATIVE_STYLES, VISUAL_STYLES } from "@definitions";
  import { CardSkeleton, Dropdown, StoryboardTitle } from "@molecules";
  import { CardHand, EntityCard } from "@organisms";
  import { app } from "@state";
  import { get_signature_color, pick_random, to_style_dropdown_items } from "@utils";

  const PREFIXES = {
    STANDARD: ["The Story of", "The Adventures of", "The Tale of", "The Legend of", "The Saga of", "Chronicles of", "The Journey of"],
    FRACTAL: ["Adventures in", "Tales from", "The Fractal of", "Journey to"],
  };

  /** @type {Array<{ type: "ai" | "fractal" | "user"; role_label: string; grid_class: string; extra_class?: string; panel_card?: string }>} */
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
      panel_card: "user",
    },
  ];

  let custom_title = $state("");
  let is_custom = $state(false);

  const NARRATIVE_STYLE_OPTIONS = to_style_dropdown_items(NARRATIVE_STYLES, "default");
  const VISUAL_STYLE_OPTIONS = to_style_dropdown_items(VISUAL_STYLES, "none");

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
    // cast lives in storymode; showing it here made deployed entities look
    // like they were still waiting to be picked.
    if (type === "ai") return app.selected_ai;
    if (type === "fractal") return app.selected_fractal;
    return app.selected_user;
  }
</script>

{#if app.entities_loaded}
  <div
    role="banner"
    class="@container pointer-events-none z-sticky col-start-1 col-end-13 row-start-1 row-end-3 flex items-center justify-center self-end md:col-start-1 md:col-end-13 md:row-start-1 md:row-end-4 md:items-stretch md:pb-[calc(var(--spacing-grid-row-unit)*0.5)]">
    <StoryboardTitle
      editable={true}
      {is_custom}
      {custom_title}
      parts={title_parts}
      oninput={(text) => {
        custom_title = text;
        is_custom = true;
      }}
      onreset={() => {
        is_custom = false;
        custom_title = "";
        app.card_hand.regenerate_count++;
      }} />
  </div>
{/if}

{#each SLOTS as slot (slot.type)}
  {@const entity = get_slot_entity(slot.type)}
  <div
    data-slot-type={app.entities_loaded ? slot.type : undefined}
    data-panel-card={app.entities_loaded ? slot.panel_card : undefined}
    class={["relative z-10 flex h-full min-h-0 items-center justify-center", slot.extra_class, slot.grid_class]}>
    {#if !app.entities_loaded}
      <CardSkeleton />
    {:else}
      <EntityCard
        variant={entity ? "panel" : "slot"}
        type={slot.type}
        {entity}
        role_label={slot.role_label}
        onclick={() => (entity ? app.toggle_profile(true, entity, slot.type) : app.open_card_hand(slot.type))} />
    {/if}
  </div>
{/each}

{#if app.entities_loaded}
  <div
    class="pointer-events-none z-20 col-start-1 col-end-13 row-start-12 flex items-center justify-center gap-tight md:col-start-4 md:col-end-10 md:row-start-9 md:row-end-11 md:gap-standard">
    <Dropdown
      id="story-narrative-style"
      value={app.selected_narrative_style ?? "default"}
      items={NARRATIVE_STYLE_OPTIONS}
      label="Select Narrative Style"
      matchWidth={false}
      dropdownWidth="w-80"
      align="center"
      variant="bare"
      class="group/trigger pointer-events-auto block cursor-pointer p-0 outline-none data-disabled:cursor-default"
      trigger_style="min-width: var(--spacing-grid-row-unit); min-height: var(--spacing-grid-row-unit); aspect-ratio: 1 / 1;"
      onchange={(val) => (app.selected_narrative_style = typeof val === "string" ? val : null)}>
      {#snippet trigger_content({ selected_item })}
        {@const active_narrative = (app.selected_narrative_style && NARRATIVE_STYLES[app.selected_narrative_style]) || NARRATIVE_STYLES.default}
        <div
          use:tooltip={selected_item?.tooltip || active_narrative.description}
          class="pointer-events-auto relative flex aspect-square size-full transform-gpu items-center justify-center overflow-hidden rounded-tight border border-solid border-gunmetal bg-black/40 opacity-70 shadow-standard transition-[transform,opacity,border-color,box-shadow,filter] duration-fast ease-out group-data-[state=open]/trigger:scale-lift group-data-[state=open]/trigger:border-white/40 group-data-[state=open]/trigger:opacity-100 hover:scale-lift hover:border-white/25 hover:opacity-100 hover:brightness-110 active:scale-sink">
          <Avatar src={active_narrative.portrait || ""} alt={active_narrative.name || "Narrative Style"} class="rounded-[inherit]" />
        </div>
      {/snippet}
    </Dropdown>
    <Dropdown
      id="story-visual-style"
      value={app.selected_visual_style ?? "none"}
      items={VISUAL_STYLE_OPTIONS}
      label="Select Visual Style"
      matchWidth={false}
      dropdownWidth="w-80"
      align="center"
      variant="bare"
      class="group/trigger pointer-events-auto block cursor-pointer p-0 outline-none data-disabled:cursor-default"
      trigger_style="min-width: var(--spacing-grid-row-unit); min-height: var(--spacing-grid-row-unit); aspect-ratio: 1 / 1;"
      onchange={(val) => (app.selected_visual_style = typeof val === "string" ? val : null)}>
      {#snippet trigger_content({ selected_item })}
        {@const active_visual = (app.selected_visual_style && VISUAL_STYLES[app.selected_visual_style]) || VISUAL_STYLES.none}
        <div
          use:tooltip={selected_item?.tooltip || active_visual.description}
          class="pointer-events-auto relative flex aspect-square size-full transform-gpu items-center justify-center overflow-hidden rounded-tight border border-solid border-gunmetal bg-black/40 opacity-70 shadow-standard transition-[transform,opacity,border-color,box-shadow,filter] duration-fast ease-out group-data-[state=open]/trigger:scale-lift group-data-[state=open]/trigger:border-white/40 group-data-[state=open]/trigger:opacity-100 hover:scale-lift hover:border-white/25 hover:opacity-100 hover:brightness-110 active:scale-sink">
          <Avatar src={active_visual.portrait || ""} alt={active_visual.name || "Visual Style"} class="rounded-[inherit]" />
        </div>
      {/snippet}
    </Dropdown>
  </div>

  <CardHand is_open={app.card_hand.open} card_hand_type={app.card_hand.type} />
{/if}
