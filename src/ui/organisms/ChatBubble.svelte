<script>
  /**
   * @file src/ui/organisms/ChatBubble.svelte
   * Unified message chassis for headers, narrative prose, thoughts, dormant TTS wires, edits, and prologue/epilogue cards.
   */
  import { Accordion, Avatar, Button, Icon, Typewriter, tooltip } from "@atoms";
  import { NARRATIVE_STYLES, VISUAL_STYLES } from "@definitions";

  import { FeedShell, StoryboardTitle, TextField } from "@molecules";
  import { parse_message } from "@simulation";
  import { app, execution, session } from "@state";
  import { colorize_entity_mentions, copy_text_to_clipboard, entity_avatar_props, format_time_label, resolve_style_entry, safe_html } from "@utils";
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
    get_entity_actions = () => [],
  } = $props();

  let is_focused = $state(false);
  let local_text = $state("");
  let is_typing_finished = $state(false);
  let was_streaming = $state(false);
  let prose_el = $state(null);

  const is_user = $derived(sender === "user");
  const is_ai = $derived(sender === "ai");
  const is_fractal = $derived(sender === "fractal");
  const is_bookend = $derived(Boolean(meta?.is_prologue || meta?.is_epilogue));

  const entity = $derived(session.resolve_feed_entity(sender));

  const signature_color = $derived(session.sender_signature_color(sender));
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
  const time_label = $derived(format_time_label(timestamp));
  const entity_display_name = $derived(entity?.name || character_name || (is_fractal ? "Fractal" : sender));
  const should_use_typewriter = $derived(is_streaming_target || (was_streaming && !is_typing_finished));
  const engine_telemetry = $derived(app.settings.dev_mode && is_ai ? meta?.telemetry || null : null);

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

  // Settled prose only: the Typewriter owns the DOM while streaming, and the
  // safe_html branch owns this container once typing finishes.
  $effect(() => {
    const container = prose_el;
    const settled_text = should_use_typewriter ? "" : display_text;
    const current_entities = session.display_entities;
    const speaker = entity;
    if (!container || !settled_text) return;
    colorize_entity_mentions(container, speaker, current_entities);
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
    if (!(await copy_text_to_clipboard(text))) console.error("Failed to copy message text to clipboard.");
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
    class="touch-target-coarse text-white/85 transition-colors hover:text-white disabled:opacity-30">
    <Icon name={icon} class="size-4" />
  </Button>
{/snippet}

{#snippet entity_trio()}
  {const a = $derived(session.active_ai || app.selected_ai)}
  {const f = $derived(session.active_fractal || app.selected_fractal)}
  {const u = $derived(session.active_user || app.selected_user)}
  {const story_styles = $derived(
    [
      {
        kind: "narrative",
        role_label: "Narrative Style",
        icon: "book",
        entry: resolve_style_entry(session.active_story?.narrative_style ?? app.selected_narrative_style, NARRATIVE_STYLES),
      },
      {
        kind: "visual",
        role_label: "Visual Style",
        icon: "paintbrush",
        entry: resolve_style_entry(session.active_story?.visual_style ?? app.selected_visual_style, VISUAL_STYLES),
      },
    ].filter((style) => style.entry && style.entry.id !== "default"),
  )}
  <div class="my-tight flex h-character-card-height w-full items-stretch gap-tight max-md:overflow-x-auto md:gap-standard" data-msg-trio>
    {#if a}
      <div class="min-w-0 grow max-md:min-w-28" data-msg-card="ai">
        <EntityCard entity={a} type="ai" variant="message" actions={get_entity_actions("ai")} onclick={() => app.open_profile(a, "ai")} />
      </div>
    {/if}
    {#if f}
      <div class="flex min-w-0 grow-2 flex-col gap-tight max-md:min-w-56 md:gap-standard" data-msg-card="fractal">
        <div class="min-h-0 flex-1">
          <EntityCard entity={f} type="fractal" variant="message" actions={get_entity_actions("fractal")} onclick={() => app.open_profile(f, "fractal")} />
        </div>
        {#if story_styles.length > 0}
          <div class={["grid shrink-0 gap-tight md:gap-standard", story_styles.length === 1 ? "grid-cols-1" : "grid-cols-2"]} data-msg-styles>
            {#each story_styles as style (style.kind)}
              <div
                data-msg-style={style.kind}
                {@attach tooltip(style.entry.prompt ? `${style.entry.name}: ${style.entry.prompt}` : style.entry.name)}
                role="img"
                aria-label={`${style.kind === "narrative" ? "Narrative" : "Visual"} style: ${style.entry.name}`}
                class={["min-h-0 w-full", story_styles.length === 1 ? "aspect-2/1" : "aspect-square"]}>
                <EntityCard
                  variant="badge"
                  preview={true}
                  role_label={style.role_label}
                  icon={style.icon}
                  entity={{ name: style.entry.name, profile_picture: style.entry.portrait }} />
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
    {#if u}
      <div class="min-w-0 grow max-md:min-w-28" data-msg-card="user">
        <EntityCard entity={u} type="user" variant="message" actions={get_entity_actions("user")} onclick={() => app.open_profile(u, "user")} />
      </div>
    {/if}
  </div>
{/snippet}

{#snippet speaker_gutter(side, role)}
  {const gutter_actions = $derived(get_entity_actions(role))}
  <div
    style:--color-signature={signature_color}
    data-extended={is_extended}
    class={[
      "group/gutter pointer-events-auto absolute top-1/2 isolate z-10 flex -translate-y-1/2 items-center",
      side === "right" ? "right-[calc(var(--spacing-grid-column-unit)*0.5)] flex-row-reverse" : "left-[calc(var(--spacing-grid-column-unit)*0.5)] flex-row",
    ]}>
    <button
      type="button"
      onclick={(e) => {
        e.stopPropagation();
        if (entity) app.toggle_profile(true, entity);
      }}
      class="relative z-10 m-0 aspect-3/4 w-grid-column-unit shrink-0 transform-[translateZ(0)] cursor-pointer overflow-hidden rounded-tight border border-solid border-signature bg-black/60 p-0 shadow-ambient transition duration-standard ease-out select-none hover:scale-lift hover:border-signature hover:shadow-[0_0_calc(var(--spacing-unit)*4)_color-mix(in_oklch,var(--color-signature)_20%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      aria-label={`Open ${entity_display_name} profile`}>
      <Avatar
        {...entity_avatar_props(entity)}
        alt=""
        class="h-full w-full rounded-[inherit] [&_img]:h-full [&_img]:w-full [&_img]:rounded-[inherit] [&_img]:object-cover [&_img]:object-top" />
    </button>

    {#if gutter_actions.length > 0}
      <div
        data-gutter-wing
        class={[
          "pointer-events-none flex items-center gap-tight rounded-tight border border-signature/35 bg-[oklch(from_var(--color-chalk)_l_c_h/0.82)] p-tight opacity-0 shadow-ambient backdrop-blur-mist transition-[transform,opacity] duration-standard ease-out motion-reduce:transition-none",
          side === "right" ? "mr-tight translate-x-2" : "ml-tight -translate-x-2",
          "group-hover/gutter:pointer-events-auto group-hover/gutter:translate-x-0 group-hover/gutter:opacity-100 group-focus-visible/gutter:pointer-events-auto group-focus-visible/gutter:translate-x-0 group-focus-visible/gutter:opacity-100 group-has-focus-visible/gutter:pointer-events-auto group-has-focus-visible/gutter:translate-x-0 group-has-focus-visible/gutter:opacity-100",
          "[@media(hover:none)]:pointer-events-auto [@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100",
        ]}>
        {#each gutter_actions as action (action.label)}
          <Button
            variant="invisible"
            size="small"
            square={true}
            actions={[tooltip]}
            aria-label={action.label}
            disabled={action.disabled}
            onclick={(e) => {
              e.stopPropagation();
              action.handler?.();
            }}
            class="touch-target-coarse text-frisk/90 hover:text-white disabled:opacity-30">
            <Icon name={action.icon} class="size-4" />
          </Button>
        {/each}
      </div>
    {/if}
  </div>
{/snippet}

{#if (sender !== "system" || app.settings.dev_mode) && (has_display_text || think_block || busy || is_editing || is_bookend)}
  <FeedShell
    {signature_color}
    outer_class={[
      "pointer-events-none items-start",
      is_user ? "justify-end pr-[calc(var(--spacing-grid-column-unit)*2)]"
      : is_ai ? "justify-start pl-[calc(var(--spacing-grid-column-unit)*2)]"
      : "justify-center",
    ]}
    panel_class="pointer-events-auto w-[calc(var(--spacing-grid-column-unit)*5)] rounded-standard transition-[color,background-color,border-color,opacity,transform] duration-slow ease-drawer outline-none"
    data-active={is_extended}
    tabindex="0"
    onclick={handle_message_click}
    onfocusin={() => (is_focused = true)}
    onfocusout={handle_focus_out}
    role="region"
    aria-label="Message Context">
    {#snippet leading()}
      {#if (is_ai || is_fractal) && entity && !is_bookend}
        {@render speaker_gutter("left", is_fractal ? "fractal" : "ai")}
      {/if}
    {/snippet}

    {#snippet header()}
      {#if is_extended}
        <div
          class="relative flex h-9 w-full items-center justify-between overflow-hidden rounded-t-[15px] bg-signature px-standard transition-opacity duration-standard ease-out">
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
    {/snippet}

    <div class="relative p-standard">
      {#if !is_extended && !is_editing && !is_bookend}
        <button
          type="button"
          aria-label="Show message actions"
          onclick={(e) => {
            e.stopPropagation();
            on_toggle_pin?.();
          }}
          class="touch-target-coarse absolute top-1 right-1 z-10 inline-flex items-center justify-center text-white/60 transition-colors hover:text-white focus-visible:outline focus-visible:outline-white [@media(hover:hover)]:hidden">
          <Icon name="chevron_down" class="size-4" />
        </button>
      {/if}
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
              <div class="think-block-container contents" {@attach safe_html(think_block)}></div>
            </div>
          </Accordion>
        </div>
      {/if}

      {#snippet PhysicsRow(label, data)}
        <div class="flex flex-wrap items-center gap-tight">
          <span class="text-dev uppercase">{label}</span>
          {#if data.step_distance != null}<span>step:{data.step_distance.toFixed(2)}</span>{/if}
          {#if data.stagnation != null}<span>stagnation:{data.stagnation.toFixed(2)}</span>{/if}
          {#if data.future_alignment != null}<span>future:{data.future_alignment.toFixed(2)}</span>{/if}
          {#each data.flags || [] as flag (flag)}
            <span class="rounded-sharp border border-dev/40 bg-dev/10 px-1.5 py-0.5 text-dev">{flag}</span>
          {/each}
        </div>
      {/snippet}

      {#if engine_telemetry}
        <div class="mb-standard">
          <Accordion label="Engine Telemetry">
            <div class="terminal-box flex flex-col gap-tight p-standard type-data text-frisk">
              {#if engine_telemetry.physics}
                {@render PhysicsRow("Physics", engine_telemetry.physics)}
                {#if engine_telemetry.physics_cue}
                  <div class="text-dev/90">{engine_telemetry.physics_cue}</div>
                {/if}
              {/if}

              {#if engine_telemetry.post_physics}
                {@render PhysicsRow("Post", engine_telemetry.post_physics)}
              {/if}
            </div>
          </Accordion>
        </div>
      {/if}

      {#if is_editing}
        <TextField bind:value={local_text} is_edit={true} {signature_color} variant="bare" placeholder="Edit message..." />
      {:else if has_display_text || busy}
        <div
          class="max-w-[65ch] type-body text-pretty text-white [&_.dialogue]:text-[1.12em] [&_.dialogue]:font-bold [&_em]:italic [&_em]:opacity-75 [&_p]:mb-standard [&_p:last-child]:mb-0 [&_strong]:text-signature [&_strong]:[text-shadow:0_0_8px_color-mix(in_oklch,var(--color-signature,var(--color-frozen)),transparent_85%)]"
          style:content-visibility={!should_use_typewriter ? "auto" : undefined}>
          {#if !has_display_text}
            <span role="status" aria-label="Generating response" class="inline-block animate-blink text-signature motion-reduce:animate-none">▌</span>
          {:else if should_use_typewriter}
            <Typewriter target_html={display_text} bind:is_finished={is_typing_finished} show_cursor={true} cursor_style="block" />
          {:else}
            <div bind:this={prose_el} class="display-text-container contents" {@attach safe_html(display_text)}></div>
          {/if}
        </div>
      {/if}
    </div>

    {#snippet trailing()}
      {#if is_user && entity && !is_bookend}
        {@render speaker_gutter("right", "user")}
      {/if}
    {/snippet}
  </FeedShell>
{/if}
