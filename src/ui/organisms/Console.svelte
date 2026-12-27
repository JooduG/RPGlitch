<script>
  /**
   * @file src/ui/organisms/Console.svelte
   * Persistent glass pill console: storyboard bar, storymode composer, settings control panel, and story conclusion controls.
   */
  import { Accordion, Backdrop, Button, Icon, ProgressBar, ScrollArea, Shimmer, Slider, Toggle, tooltip } from "@atoms";
  import { Audio, embedder, pulse, roll, shimmy, stab } from "@media";
  import { Dialog, TextField } from "@molecules";
  import { app, execution, session } from "@state";
  import { get_signature_color } from "@utils";
  import StoryLibrary from "./StoryLibrary.svelte";
  import { ConsoleState, is_active_epilogue } from "./Console.svelte.js";

  const PROLOGUE_PHRASES = ["INITIALIZING SIMULATION...", "SETTING THE STAGE...", "ONCE UPON A TIMING...", "WRITING PROLOGUE..."];

  /** @type {{ on_shuffle?: () => void; on_begin?: () => void; is_shuffling?: boolean }} */
  let { on_shuffle = () => {}, on_begin = () => {}, is_shuffling = false } = $props();

  const console_state = new ConsoleState();

  // --- AUDIO STATE ---
  let previous_volume = $state(1.0);
  let explicitly_muted = $state(true);
  let phrase_index = $state(0);
  let keyboard_inset = $state(0);

  // --- DERIVED ---
  const is_storymode = $derived(app.view === "storymode");
  const panel_open = $derived(app.control_panel_open);
  const has_text = $derived(console_state.value.length > 0);
  const is_muted = $derived(Audio.volume === 0 || explicitly_muted);
  const has_active_story = $derived(Boolean(session.active_id));
  const ready_to_begin = $derived(has_active_story || (app.selected_ai !== null && app.selected_user !== null && app.selected_fractal !== null));
  const send_blocked = $derived(execution.busy || execution.loading || panel_open);
  const signature_color = $derived(get_signature_color(session.active_user || app.selected_user, "var(--color-gunmetal)"));

  const story_concluded = $derived(session.feed.some(is_active_epilogue));
  const story_locked = $derived(execution.phase === "locked" || story_concluded);

  const label_text = $derived(
    execution.loading ? PROLOGUE_PHRASES[phrase_index]
    : has_active_story ? "ENTER STORYMODE"
    : ready_to_begin ? "BEGIN STORY"
    : `SELECT ENTITIES (${(app.selected_ai ? 1 : 0) + (app.selected_user ? 1 : 0) + (app.selected_fractal ? 1 : 0)}/3)`,
  );

  // --- EFFECTS ---
  $effect(() => {
    app.composer_draft = console_state.value;
  });

  $effect(() => {
    if (!execution.loading) {
      phrase_index = 0;
      return;
    }
    const interval = setInterval(() => {
      phrase_index = (phrase_index + 1) % PROLOGUE_PHRASES.length;
    }, 2800);
    return () => clearInterval(interval);
  });

  $effect(() => {
    if (is_storymode && console_state.textarea && !panel_open) console_state.textarea.focus();
  });

  $effect(() => {
    if (!send_blocked && console_state.pending.length > 0) console_state.drain_pending_queue();
  });

  $effect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    let frame_id = 0;
    const update_inset = () => {
      frame_id = 0;
      keyboard_inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    };
    const schedule = () => {
      if (!frame_id) frame_id = requestAnimationFrame(update_inset);
    };
    vv.addEventListener("resize", schedule);
    vv.addEventListener("scroll", schedule);
    return () => {
      vv.removeEventListener("resize", schedule);
      vv.removeEventListener("scroll", schedule);
      if (frame_id) cancelAnimationFrame(frame_id);
    };
  });

  // --- AUDIO ACTIONS ---
  function unmute_audio() {
    explicitly_muted = false;
    Audio.volume = previous_volume || 1.0;
    Audio.is_muted = false;
  }

  function toggle_mute() {
    if (is_muted) {
      unmute_audio();
    } else {
      previous_volume = Audio.volume;
      explicitly_muted = true;
      Audio.volume = 0;
      Audio.is_muted = true;
    }
  }

  function handle_primary_storyboard_click() {
    if (has_active_story) app.set_view("storymode");
    else if (ready_to_begin && !execution.loading) on_begin();
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key !== "Escape" || !panel_open) return;
    if (console_state.is_confirming_reset || console_state.show_end_story_modal || document.querySelector('[role="alertdialog"], [role="dialog"]')) return;
    app.control_panel_open = false;
  }} />

{#if panel_open}
  <Backdrop layer="console" onclick={() => (app.control_panel_open = false)} />
{/if}

{#snippet settings_gear()}
  <Button
    flank={true}
    variant={panel_open ? "secondary" : "invisible"}
    aria-label="Settings"
    onclick={() => (app.control_panel_open = !app.control_panel_open)}
    actions={[roll, tooltip]}
    class="touch-target-coarse">
    <Icon name="settings" class={["block size-icon-medium transition-transform", panel_open && "rotate-90 opacity-100"]} />
  </Button>
{/snippet}

{#snippet storyboard_bar()}
  {@render settings_gear()}

  {#if !has_active_story && embedder.status === "warming"}
    <ProgressBar value={embedder.progress} class="flex-1" />
  {:else}
    <Button
      class="group touch-target-coarse flex-1"
      data-ready={ready_to_begin}
      variant="invisible"
      busy={!ready_to_begin || execution.loading}
      disabled={panel_open}
      onclick={handle_primary_storyboard_click}
      actions={[pulse, [tooltip, has_active_story ? "Active story in progress - click to resume" : null]]}>
      <h6
        class={[
          "inline-flex items-center gap-tight whitespace-nowrap transition duration-standard",
          ready_to_begin ?
            "text-green [text-shadow:0_0_0.5rem_color-mix(in_oklch,var(--color-green)_25%,transparent)] group-hover:scale-105 group-hover:brightness-125"
          : "text-frisk/80",
        ]}>
        {#if has_active_story}
          <span aria-hidden="true" class="inline-block size-2 shrink-0 animate-pulse rounded-full bg-green shadow-glow"></span>
        {/if}
        {label_text}
      </h6>
    </Button>
  {/if}

  <Button
    flank={true}
    variant="invisible"
    actions={[shimmy, tooltip]}
    aria-label="Shuffle Storyboard"
    onclick={on_shuffle}
    class="touch-target-coarse shrink-0"
    disabled={is_shuffling || execution.loading || panel_open}>
    <Icon name="shuffle" class="block size-icon-medium" />
  </Button>
{/snippet}

{#snippet storymode_bar()}
  <textarea
    bind:this={console_state.textarea}
    name="message-composer"
    class="m-0 box-border field-sizing-content max-h-60 min-w-0 flex-1 p-standard type-body text-frisk disabled:cursor-wait disabled:opacity-30"
    bind:value={console_state.value}
    onkeydown={(e) => {
      if (e.isComposing) return;
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        console_state.handle_send();
      }
    }}
    oninput={() => console_state.adjust_height()}
    placeholder={panel_open ? ""
    : console_state.is_ghostwriting ? "Ghostwriting..."
    : "Type a message..."}
    rows="1"
    disabled={panel_open || console_state.is_ghostwriting}
    aria-label="Input message"></textarea>

  {#if console_state.pending.length > 0}
    <span
      class="flex shrink-0 items-center gap-tight type-uppercase-label text-yellow"
      use:tooltip={console_state.pending.length > 1 ?
        `${console_state.pending.length} messages queued; they send when the current turn finishes.`
      : "Message queued; it sends when the current turn finishes."}>
      <span class="inline-block size-1.5 shrink-0 animate-pulse rounded-full bg-yellow" role="status" aria-label="Status indicator"></span>
      {console_state.pending.length > 1 ? `${console_state.pending.length} queued` : "Queued"}
    </span>
  {/if}

  <Button
    variant="invisible"
    onclick={() => console_state.run_ghostwrite()}
    disabled={execution.busy || panel_open || console_state.is_ghostwriting}
    aria-label="Ghostwrite"
    actions={[tooltip]}
    class="touch-target-coarse shrink-0">
    <Icon name="teardrop-fill-up" class="block size-icon-medium" />
  </Button>

  {#if execution.busy || execution.stream.active || execution.loading}
    <Button
      variant="invisible"
      disabled={panel_open}
      onclick={() => console_state.handle_stop()}
      aria-label="Stop Generation"
      actions={[[roll, -1], tooltip]}
      class="touch-target-coarse text-frisk/60 hover:text-red!">
      <Icon name="octagon" class="block size-icon-medium" />
    </Button>
  {:else}
    <Button
      variant="invisible"
      onclick={() => console_state.handle_send()}
      disabled={!console_state.value.trim() || send_blocked}
      aria-label="Send Message"
      actions={[stab, tooltip]}
      class="touch-target-coarse">
      <Icon name="send" class="block size-icon-medium" />
    </Button>
  {/if}
{/snippet}

{#snippet control_panel()}
  <div
    class={[
      "grid min-h-0 w-full overflow-hidden transition-[grid-template-rows] duration-slow ease-in-out",
      panel_open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
    ]}
    inert={!panel_open}>
    <div
      class={[
        "mx-auto flex min-h-0 w-full flex-col overflow-hidden transition-opacity md:w-[calc(var(--spacing-grid-column-unit)*5-2rem)]",
        panel_open ? "opacity-100 delay-300 duration-fast" : "opacity-0 delay-0 duration-fast",
      ]}>
      <ScrollArea class="min-h-0 w-full">
        <div class="flex w-full flex-col gap-tight px-tight pb-standard" style:--color-signature="var(--color-frozen)">
          <!-- Deck A: Audio -->
          <Accordion label="Audio" content_class="flex w-full flex-wrap items-center justify-between gap-standard">
            <Toggle
              label="NOTIFICATIONS"
              bind:value={Audio.notifications_enabled}
              onchange={(enabled) => {
                if (enabled && is_muted) unmute_audio();
              }} />
            <div class="flex min-w-0 flex-wrap items-center gap-tight">
              <Button
                variant="bare"
                onclick={toggle_mute}
                aria-label={is_muted ? "Unmute" : "Mute"}
                actions={[[tooltip, is_muted ? "Unmute" : "Mute"]]}
                class="touch-target-coarse pointer-events-auto flex h-6 w-10 shrink-0 items-center justify-center rounded-tight text-frisk/60 transition-colors hover:bg-gunmetal/50 hover:text-white focus-visible:outline focus-visible:outline-offset-1 focus-visible:outline-frozen active:scale-95">
                <Icon name={is_muted ? "volume_mute" : "volume"} class="size-5" />
              </Button>
              <div class="h-4 w-28" style:--color-signature="var(--color-dev)">
                <Slider
                  min={0}
                  max={1}
                  step={0.01}
                  bind:value={Audio.volume}
                  onchange={(value) => {
                    explicitly_muted = value === 0;
                    Audio.is_muted = value === 0;
                  }} />
              </div>
              <span class="min-w-12 text-right type-data text-frozen">{Math.round((is_muted ? 0 : Audio.volume) * 100)}%</span>
            </div>
          </Accordion>

          <!-- Deck B: Storyboard -->
          {#if app.view === "storyboard"}
            <Accordion label="Storyboard" content_class="flex flex-col gap-standard">
              <TextField is_edit={true} placeholder="Optional Opening Text" bind:value={app.prologue} />
            </Accordion>
          {/if}

          <!-- Deck C: Storymode -->
          {#if is_storymode}
            <Accordion label="Storymode" content_class="flex flex-row flex-wrap items-center gap-standard">
              <Button label="Return to Storyboard" variant="primary" size="small" onclick={() => app.set_view("storyboard")} />
              <Button
                label="END STORY"
                variant="danger"
                size="small"
                busy={console_state.is_ending_story}
                disabled={console_state.is_ending_story || execution.busy}
                onclick={() => (console_state.show_end_story_modal = true)} />
            </Accordion>
          {/if}

          <!-- Deck D: Library -->
          <StoryLibrary />

          <!-- Deck E: Advanced -->
          <Accordion label="Advanced" content_class="flex w-full flex-wrap items-center justify-between gap-standard">
            <Toggle label="DEVMODE" bind:value={app.settings.dev_mode} onchange={() => app.save_settings()} />
            <Toggle label="GRID" bind:value={app.settings.dev_grid_visible} onchange={() => app.save_settings()} />
            <Button variant="danger" size="small" onclick={() => (console_state.is_confirming_reset = true)} title="Delete All">
              <Icon name="trash" class="size-3.5 -translate-y-kinetic-shimmy-y" />
              <span>Delete All</span>
            </Button>
          </Accordion>
        </div>
      </ScrollArea>
    </div>
  </div>
{/snippet}

<!-- Main Console Chassis -->
<div
  class="pointer-events-none relative z-sticky flex w-full items-center justify-center md:min-h-[calc(var(--spacing-grid-row-unit)*0.5)]"
  style:transform={keyboard_inset > 0 ? `translateY(-${keyboard_inset}px)` : undefined}>
  <div
    class={[
      "pointer-events-auto z-sticky flex flex-col bg-frozen/30 shadow-ambient backdrop-blur-mist transition-[height,min-height,max-height,width,max-width] duration-slow ease-in-out md:max-h-[calc(var(--spacing-grid-row-unit)*9)]",
      panel_open ?
        "absolute bottom-0 w-full justify-end rounded-none p-standard md:w-[calc(var(--spacing-grid-column-unit)*5)] md:rounded-[calc(var(--spacing-grid-row-unit)*0.5)]"
      : [
          "relative h-auto w-full justify-center rounded-none px-standard py-tight md:absolute md:bottom-0 md:min-h-[calc(var(--spacing-grid-row-unit)*0.5)] md:rounded-[calc(var(--spacing-grid-row-unit)*0.5)]",
          has_text && is_storymode ?
            "border-signature shadow-[0_0_calc(var(--spacing-unit)*4)_color-mix(in_oklch,var(--color-signature,var(--color-frozen))_30%,transparent)] md:w-[calc(var(--spacing-grid-column-unit)*5)]"
          : "md:w-[max(24rem,calc(var(--spacing-grid-column-unit)*4))]",
        ],
    ]}
    style:--color-signature={is_storymode ? signature_color : undefined}
    style:view-transition-name="unified-console"
    style:width={!panel_open && story_locked ? "fit-content" : null}
    data-testid="unified-console">
    {#if execution.loading || execution.busy || console_state.is_ghostwriting}
      <Shimmer />
    {/if}

    {#if panel_open || !story_locked}
      {@render control_panel()}
    {/if}

    <div class={["flex w-full items-center justify-between gap-tight transition-colors duration-standard", panel_open && "pt-tight"]}>
      {#if app.view === "storyboard"}
        {@render storyboard_bar()}
      {:else if story_locked}
        <div class="flex w-full flex-col items-center gap-tight">
          <span class={["type-uppercase-label", session.active_story?.conclusion_status === "COLLAPSED" ? "text-rose/90" : "text-yellow/90"]}>
            {session.active_story?.conclusion_status === "COLLAPSED" ? "💀 Story Collapsed" : "✨ Story Concluded"}
          </span>
          <div class="flex w-full items-center justify-center gap-tight">
            <Button
              label="Return to Storyboard"
              variant="primary"
              size="small"
              onclick={async () => {
                app.control_panel_open = false;
                await session.clear_active();
                app.set_view("storyboard");
              }} />
            <Button label="Export Story" variant="primary" size="small" busy={console_state.is_exporting} onclick={() => console_state.handle_export_story()} />
            <Button
              label={console_state.is_rewinding ? "Rewinding…" : "⟲ Keep Chatting"}
              variant="secondary"
              size="small"
              class="min-w-40"
              busy={console_state.is_rewinding}
              onclick={() => console_state.handle_rewind()} />
          </div>
        </div>
      {:else}
        {@render settings_gear()}
        {@render storymode_bar()}
      {/if}
    </div>
  </div>
</div>

<!-- Modals (mounted at root, never inside accordions) -->
<Dialog
  type="confirm"
  bind:open={console_state.is_confirming_reset}
  title="Wipe Data?"
  message="This will permanently delete all stories, characters, and logs. This action cannot be undone."
  confirm_label="Erase all data"
  cancel_label="Keep all data"
  on_confirm={console_state.hard_reset} />

<Dialog
  bind:open={console_state.show_end_story_modal}
  title="Conclude Active Story"
  message="Would you like to author a final epilogue before concluding, or conclude immediately?"
  busy={console_state.is_ending_story}>
  {#snippet footer()}
    <Button
      variant="primary"
      onclick={() => console_state.conclude_story(true)}
      label="Generate Epilogue & Conclude"
      disabled={console_state.is_ending_story} />
    <Button variant="danger" onclick={() => console_state.conclude_story(false)} label="Conclude Immediately" disabled={console_state.is_ending_story} />
  {/snippet}
</Dialog>
