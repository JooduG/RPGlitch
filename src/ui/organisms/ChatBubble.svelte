<script>
  /**
   * @file src/ui/organisms/ChatBubble.svelte
   * Unified message chassis for headers, narrative prose, thoughts, dormant TTS wires, edits, and prologue/epilogue cards.
   */
  import { Accordion, Avatar, Button, Icon, Typewriter, tooltip } from "@atoms";
  import { NARRATIVE_STYLES, VISUAL_STYLES } from "@definitions";

  import { StoryboardTitle, TextField } from "@molecules";
  import { parse_message, render_think_html } from "@simulation";
  import { app, execution, session } from "@state";
  import { entity_avatar_props, get_signature_color, safe_html } from "@utils";
  import { open_context_menu } from "./ContextMenu.svelte";
  import EntityCard from "./EntityCard.svelte";

  let {
    id = "",
    text = "",
    sender = "system",
    character_name = "",
    timestamp = new Date(),
    on_delete = undefined,
    on_regenerate = undefined,
    on_continue = undefined,
    on_edit = undefined,
    busy = false,
    meta = {},
    is_editing = false,
    on_save = undefined,
    on_cancel = undefined,
    is_pinned = false,
    is_locked = false,
    on_toggle_pin = undefined,
  } = $props();

  let is_focused = $state(false);
  let local_text = $state("");
  let is_typing_finished = $state(false);
  let was_streaming = $state(false);

  const is_user = $derived(sender === "user");
  const is_ai = $derived(sender === "ai");
  const is_fractal = $derived(sender === "fractal");
  const is_bookend = $derived(Boolean(meta?.is_prologue || meta?.is_epilogue));

  const entity = $derived(session.resolve_feed_entity(sender, character_name));

  const signature_color = $derived(get_signature_color(entity, sender === "system" ? "var(--color-frozen)" : "var(--color-gunmetal)"));
  const is_extended = $derived(is_pinned || is_focused || is_editing);

  const is_streaming_target = $derived(
    Boolean(execution.stream.active && (execution.stream.node_id === id || (meta?.id && execution.stream.node_id === meta.id))),
  );
  const active_text = $derived(is_streaming_target ? execution.stream.content : text);
  const parsed = $derived(parse_message(active_text));
  const display_text = $derived(parsed.displayText);
  const think_block = $derived(parsed.think || meta?.think || null);
  const has_display_text = $derived(Boolean(display_text && display_text !== "<p></p>"));
  const clean_markdown = $derived((parsed.plainText || "").trim());
  const time_label = $derived(timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }));
  const entity_display_name = $derived(entity?.name || character_name || (is_fractal ? "Fractal" : sender));
  const should_use_typewriter = $derived(is_streaming_target || (was_streaming && !is_typing_finished));
  const engine_telemetry = $derived(app.settings.dev_mode && is_ai ? meta?.telemetry || null : null);

  // Only compute director think split when DevMode is actually open
  const director_split = $derived.by(() => {
    if (!app.settings.dev_mode || !think_block) return null;
    const seed = (meta?.director_staging?.directors_note || "").trim();
    if (!seed) return null;
    const plain = String(parsed.rawThink || meta?.think || "").trimStart();
    if (!plain.startsWith(seed)) return null;
    const seed_html = render_think_html(seed);
    if (!seed_html) return null;
    const remainder = plain.slice(seed.length).replace(/^\n+/, "");
    return { seed_html, remainder_html: render_think_html(remainder) };
  });

  $effect(() => {
    if (is_streaming_target) was_streaming = true;
  });

  $effect(() => {
    if (execution.stream.active && !is_streaming_target && was_streaming && !is_typing_finished) {
      is_typing_finished = true;
    }
  });

  $effect(() => {
    if (is_editing) local_text = clean_markdown;
  });

  function handle_message_click(e) {
    if (window.getSelection()?.toString()) return;
    if (/** @type {HTMLElement | null} */ (e.target)?.closest("button, input, textarea, a, select, [role='button']")) return;
    on_toggle_pin?.();
  }

  function handle_focus_out(e) {
    if (e.relatedTarget && e.currentTarget.contains(/** @type {Node} */ (e.relatedTarget))) return;
    is_focused = false;
  }

  async function handle_copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      console.error("Failed to copy text:", e);
    }
  }

  function handle_badge_contextmenu(e) {
    if (!entity) return;
    e.preventDefault();
    e.stopPropagation();
    open_context_menu({
      entity,
      type:
        is_user ? "user"
        : is_fractal ? "fractal"
        : "ai",
      surface: "storymode",
      x: e.clientX,
      y: e.clientY,
    });
  }
</script>

{#snippet HeaderBtn(icon, label, onclick, disabled = false)}
  <Button
    variant="invisible"
    size="small"
    square={true}
    aria-label={label}
    actions={[tooltip]}
    {onclick}
    {disabled}
    class="text-white/85 transition-colors hover:text-white disabled:opacity-30">
    <Icon name={icon} class="size-4" />
  </Button>
{/snippet}

{#snippet entity_trio()}
  {@const a = session.active_ai || app.selected_ai}
  {@const f = session.active_fractal || app.selected_fractal}
  {@const u = session.active_user || app.selected_user}
  {@const story_narrative_key = session.active_story?.narrative_style ?? app.selected_narrative_style ?? "default"}
  {@const story_visual_key = session.active_story?.visual_style ?? app.selected_visual_style ?? "none"}
  {@const story_narrative = NARRATIVE_STYLES[story_narrative_key] || NARRATIVE_STYLES.default}
  {@const story_visual = VISUAL_STYLES[story_visual_key] || VISUAL_STYLES.none}
  <div class="my-tight flex h-character-card-height w-full items-stretch gap-tight max-md:overflow-x-auto md:gap-standard" data-msg-trio>
    {#if a}
      <div class="min-w-0 grow max-md:min-w-28" data-msg-card="ai">
        <EntityCard entity={a} type="ai" variant="message" onclick={() => app.open_profile(a, "ai")} />
      </div>
    {/if}
    {#if f}
      <div class="flex min-w-0 grow-2 flex-col gap-tight max-md:min-w-56 md:gap-standard" data-msg-card="fractal">
        <div class="min-h-0 flex-1">
          <EntityCard entity={f} type="fractal" variant="message" onclick={() => app.open_profile(f, "fractal")} />
        </div>
        <div class="grid shrink-0 grid-cols-2 gap-tight md:gap-standard" data-msg-styles>
          <div
            data-msg-style="narrative"
            use:tooltip={`${story_narrative.name}: ${story_narrative.description}`}
            role="img"
            aria-label={`Narrative style: ${story_narrative.name}`}
            class="relative flex aspect-square min-h-0 w-full items-center justify-center overflow-hidden rounded-tight border border-solid border-signature bg-black/40 shadow-standard">
            <Avatar src={story_narrative.portrait || ""} alt={story_narrative.name || "Narrative Style"} class="rounded-[inherit]" />
          </div>
          <div
            data-msg-style="visual"
            use:tooltip={`${story_visual.name}: ${story_visual.description}`}
            role="img"
            aria-label={`Visual style: ${story_visual.name}`}
            class="relative flex aspect-square min-h-0 w-full items-center justify-center overflow-hidden rounded-tight border border-solid border-signature bg-black/40 shadow-standard">
            <Avatar src={story_visual.portrait || ""} alt={story_visual.name || "Visual Style"} class="rounded-[inherit]" />
          </div>
        </div>
      </div>
    {/if}
    {#if u}
      <div class="min-w-0 grow max-md:min-w-28" data-msg-card="user">
        <EntityCard entity={u} type="user" variant="message" onclick={() => app.open_profile(u, "user")} />
      </div>
    {/if}
  </div>
{/snippet}

{#snippet speaker_gutter(side, aria_label)}
  <button
    type="button"
    onclick={(e) => {
      e.stopPropagation();
      if (entity) app.toggle_profile(true, entity);
    }}
    oncontextmenu={handle_badge_contextmenu}
    style:--color-signature={signature_color}
    class={[
      "pointer-events-auto absolute top-1/2 isolate z-10 m-0 aspect-3/4 w-grid-column-unit -translate-y-1/2 transform-[translateZ(0)] cursor-pointer overflow-hidden rounded-tight border border-solid border-signature bg-black/60 p-0 shadow-ambient transition duration-standard ease-out select-none hover:scale-lift hover:border-signature hover:shadow-[0_0_calc(var(--spacing-unit)*4)_color-mix(in_oklch,var(--color-signature)_20%,transparent)] focus-visible:outline-none",
      side === "right" ? "right-[calc(var(--spacing-grid-column-unit)*0.5)]" : "left-[calc(var(--spacing-grid-column-unit)*0.5)]",
    ]}
    aria-label={aria_label}>
    <Avatar
      {...entity_avatar_props(entity)}
      alt=""
      class="h-full w-full rounded-[inherit] [&_img]:h-full [&_img]:w-full [&_img]:rounded-[inherit] [&_img]:object-cover [&_img]:object-top" />
  </button>
{/snippet}

{#if (sender !== "system" || app.settings.dev_mode) && (has_display_text || think_block || busy || is_editing || is_bookend)}
  <div
    class={[
      "pointer-events-none relative flex w-full items-start p-standard transition duration-fast",
      is_user ? "justify-end pr-[calc(var(--spacing-grid-column-unit)*2)]"
      : is_ai ? "justify-start pl-[calc(var(--spacing-grid-column-unit)*2)]"
      : "justify-center",
    ]}>
    {#if (is_ai || is_fractal) && entity && !is_bookend}
      {@render speaker_gutter("left", `${is_fractal ? "Fractal" : "Character"} Menu`)}
    {/if}

    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      data-active={is_extended}
      class="group glass-panel pointer-events-auto relative flex w-[calc(var(--spacing-grid-column-unit)*5)] min-w-0 flex-col rounded-standard transition-[width,color,background-color,border-color,opacity,transform] duration-slow ease-drawer outline-none"
      style:--color-signature={signature_color}
      tabindex="0"
      onclick={handle_message_click}
      onfocusin={() => (is_focused = true)}
      onfocusout={handle_focus_out}
      role="region"
      aria-label="Message Context">
      {#if is_extended}
        <div
          class="relative flex h-9 w-full items-center justify-between overflow-hidden rounded-t-[15px] border-b border-white/10 bg-signature px-standard transition-opacity duration-standard ease-out">
          <div class="flex items-center gap-tight overflow-hidden">
            <span class="type-uppercase-label whitespace-nowrap text-white">{entity_display_name}</span>
            <span class="type-data text-white/60">{time_label}</span>
          </div>

          <div class="flex items-center gap-tight">
            {#if is_editing}
              {@render HeaderBtn("check", "Save", () => on_save?.(local_text))}
              {@render HeaderBtn("close", "Cancel", on_cancel)}
            {:else}
              {#if is_ai}
                {@render HeaderBtn("play", is_locked ? "Locked: already consolidated" : "Continue", on_continue, execution.busy || is_locked)}
                {@render HeaderBtn("refresh", is_locked ? "Locked: already consolidated" : "Regenerate", on_regenerate, execution.busy || is_locked)}
              {/if}
              {@render HeaderBtn("edit", is_locked ? "Locked: already consolidated" : "Edit", on_edit, is_locked)}
              {@render HeaderBtn("copy", "Copy", handle_copy)}
              {@render HeaderBtn("trash", is_locked ? "Locked: already consolidated" : "Delete", on_delete, is_locked)}
            {/if}
          </div>
        </div>
      {/if}

      <div class="relative p-standard">
        {#if is_bookend}
          <div
            class={meta?.is_epilogue ? "flex flex-col items-center gap-standard text-center" : undefined}
            data-msg-prologue={meta?.is_prologue ? "" : undefined}
            data-msg-epilogue={meta?.is_epilogue ? "" : undefined}>
            <StoryboardTitle title={app.story_title} parts={app.story_title_parts} />
            {@render entity_trio()}
          </div>
        {/if}

        {#if app.settings.dev_mode && think_block}
          <div class="mb-standard">
            <Accordion label="Thoughts">
              <div
                class="terminal-box max-h-75 overflow-y-auto p-standard type-data text-pretty text-frisk [&_.think-block-container]:font-mono! [&_.think-block-container_*]:font-mono! [&_em]:italic [&_em]:opacity-75 [&_p]:mb-standard">
                {#if director_split}
                  <div class="mb-tight border-l-2 border-dev bg-dev/10 px-tight py-1 text-dev">
                    <div class="think-block-container contents" use:safe_html={director_split.seed_html}></div>
                  </div>
                  {#if director_split.remainder_html}
                    <div class="think-block-container contents" use:safe_html={director_split.remainder_html}></div>
                  {/if}
                {:else}
                  <div class="think-block-container contents" use:safe_html={think_block}></div>
                {/if}
              </div>
            </Accordion>
          </div>
        {/if}

        {#if engine_telemetry}
          <div class="mb-standard">
            <Accordion label="Engine Telemetry">
              <div class="terminal-box flex flex-col gap-tight p-standard type-data text-frisk">
                {#if engine_telemetry.physics}
                  {@const p = engine_telemetry.physics}
                  <div class="flex flex-wrap items-center gap-tight">
                    <span class="text-dev uppercase">Physics</span>
                    {#if p.step_dist != null}<span>step:{p.step_dist.toFixed(2)}</span>{/if}
                    {#if p.stagnation != null}<span>stag:{p.stagnation.toFixed(2)}</span>{/if}
                    {#if p.future_pull != null}<span>fut:{p.future_pull.toFixed(2)}</span>{/if}
                    {#each p.flags || [] as flag (flag)}
                      <span class="rounded-sharp border border-dev/40 bg-dev/10 px-1.5 py-0.5 text-dev">{flag}</span>
                    {/each}
                  </div>
                  {#if engine_telemetry.physics_cue}
                    <div class="text-dev/90">{engine_telemetry.physics_cue}</div>
                  {/if}
                {/if}

                {#if engine_telemetry.post_physics}
                  {@const pp = engine_telemetry.post_physics}
                  <div class="flex flex-wrap items-center gap-tight">
                    <span class="text-dev uppercase">Post</span>
                    {#if pp.step_dist != null}<span>step:{pp.step_dist.toFixed(2)}</span>{/if}
                    {#if pp.stagnation != null}<span>stag:{pp.stagnation.toFixed(2)}</span>{/if}
                    {#if pp.future_pull != null}<span>fut:{pp.future_pull.toFixed(2)}</span>{/if}
                    {#each pp.flags || [] as flag (flag)}
                      <span class="rounded-sharp border border-dev/40 bg-dev/10 px-1.5 py-0.5 text-dev">{flag}</span>
                    {/each}
                  </div>
                {/if}

                {#if engine_telemetry.hygiene}
                  {@const h = engine_telemetry.hygiene}
                  <div class="flex flex-wrap items-center gap-tight">
                    <span class="text-dev uppercase">Hygiene</span>
                    {#if engine_telemetry.hygiene_cue}
                      <span class="text-dev/90">{engine_telemetry.hygiene_cue}</span>
                    {:else}
                      <span class="text-frisk/70">clean</span>
                    {/if}
                    {#if h.opener_streak >= 3}<span>opener:{h.opener_streak}</span>{/if}
                    {#if h.repeated_words?.length}<span>words:{h.repeated_words.length}</span>{/if}
                    {#if h.repeated_bigrams?.length}<span>bigrams:{h.repeated_bigrams.length}</span>{/if}
                  </div>
                {/if}

                {#if engine_telemetry.lawfulness}
                  {@const l = engine_telemetry.lawfulness}
                  <div class="flex flex-wrap items-center gap-tight">
                    <span class="text-dev uppercase">Lawfulness</span>
                    <span
                      class={["rounded-sharp border px-1.5 py-0.5", l.passed ? "border-white/10 bg-white/5 text-frisk" : "border-dev/40 bg-dev/10 text-dev"]}>
                      {l.passed ? "PASS" : "WARN"}
                    </span>
                    <span>pov:{l.pov?.expected}{l.pov?.ok ? "" : "!"}</span>
                    <span>tense:{l.present_tense?.pct ?? 100}%</span>
                    <span>think:{l.think_words ?? 0}w</span>
                    {#if l.issues?.length}
                      <span class="text-dev/90">{l.issues.join(" · ")}</span>
                    {/if}
                  </div>
                {/if}
              </div>
            </Accordion>
          </div>
        {/if}

        {#if is_editing}
          <TextField bind:value={local_text} is_edit={true} {signature_color} variant="bare" placeholder="Edit message..." />
        {:else if has_display_text || busy}
          <div
            class="type-body text-pretty text-white [&_.dialogue]:text-[1.12em] [&_.dialogue]:font-bold [&_em]:italic [&_em]:opacity-75 [&_p]:mb-standard [&_p:last-child]:mb-0 [&_strong]:text-signature [&_strong]:[text-shadow:0_0_8px_color-mix(in_oklch,var(--color-signature,var(--color-frozen)),transparent_85%)]"
            style:content-visibility={!should_use_typewriter ? "auto" : undefined}>
            {#if !has_display_text}
              <span role="status" aria-label="Generating response" class="inline-block animate-blink text-signature motion-reduce:animate-none">▌</span>
            {:else if should_use_typewriter}
              <Typewriter target_html={display_text} bind:is_finished={is_typing_finished} show_cursor={true} cursor_style="block" />
            {:else}
              <div class="display-text-container contents" use:safe_html={display_text}></div>
            {/if}
          </div>
        {/if}
      </div>
    </div>

    {#if is_user && entity && !is_bookend}
      {@render speaker_gutter("right", "User Persona Menu")}
    {/if}
  </div>
{/if}
