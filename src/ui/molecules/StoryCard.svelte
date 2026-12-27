<script>
  /**
   * @file src/ui/molecules/StoryCard.svelte
   * Interactive story archive card with inline title editing, export, and delete actions.
   */
  import { Button, Icon, tooltip } from "@atoms";
  import { format_iso_date, get_signature_color } from "@utils";
  import { tick } from "svelte";

  /**
   * @typedef {Object} StoryRecord
   * @property {string|number} [id]
   * @property {string} [title]
   * @property {string} [signature_color]
   * @property {string} [state]
   * @property {number|string|Date} [last_played]
   * @property {string} [fractal_profile_picture]
   */

  /** @type {{
   *    story: StoryRecord,
   *    active?: boolean,
   *    onclick?: (e: MouseEvent) => void,
   *    ondelete?: ((story: StoryRecord) => void) | null,
   *    onrename?: ((story: StoryRecord, title: string) => void) | null,
   *    onexport?: ((story: StoryRecord) => void) | null
   *  }} */
  let { story, active = false, onclick = () => {}, ondelete = null, onrename = null, onexport = null } = $props();

  const signature_color = $derived(get_signature_color({ signature_color: story.signature_color }, "var(--color-gunmetal)"));

  let is_editing_title = $state(false);
  let title_draft = $state("");
  /** @type {HTMLInputElement | undefined} */
  let title_input = $state();

  function start_edit_title(e) {
    e.stopPropagation();
    title_draft = story.title || "";
    is_editing_title = true;
    void tick().then(() => {
      title_input?.focus();
      title_input?.select();
    });
  }

  function commit_title() {
    if (!is_editing_title) return;
    const trimmed = title_draft.trim();
    is_editing_title = false;
    if (trimmed && trimmed !== story.title) onrename?.(story, trimmed);
  }
</script>

{#snippet CardAction(icon, label, handler, danger = false)}
  <Button
    variant="invisible"
    size="small"
    square={true}
    aria-label={label}
    actions={[tooltip]}
    onclick={(e) => {
      e.stopPropagation();
      handler(e);
    }}
    class={[
      "touch-target-coarse size-7 rounded-tight border border-signature/30 bg-signature/20 p-1 text-frisk backdrop-blur-haze transition-colors duration-fast",
      danger ? "hover:border-red/50 hover:bg-red/25 hover:text-red" : "hover:border-signature/60 hover:bg-signature/40 hover:text-frisk",
    ]}>
    <Icon name={icon} class="size-4" />
  </Button>
{/snippet}

<div
  role="group"
  aria-label={story.title || "Story card"}
  class={[
    "group @container relative flex w-full transform-[translateZ(0)] cursor-pointer items-center justify-between gap-tight overflow-hidden rounded-tight border bg-black/15 p-tight text-left backdrop-blur-haze transition duration-standard ease-in-out @sm:p-standard",
    active ?
      "border-signature bg-white/10 shadow-[0_0_var(--spacing-standard)_var(--color-signature),var(--shadow-standard)]"
    : "border-transparent shadow-whisper hover:border-signature hover:bg-white/10 hover:shadow-standard",
  ]}
  style:--color-signature={signature_color}>
  <Button variant="invisible" cover={true} aria-label={`Open ${story.title || "story"}`} {onclick} />

  <div class="pointer-events-none relative z-10 flex min-w-0 flex-1 flex-col gap-tight pl-tight">
    <h4 class="m-0 truncate text-frisk">
      {#if is_editing_title}
        <input
          bind:this={title_input}
          bind:value={title_draft}
          aria-label="Story title"
          class="pointer-events-auto w-full rounded-sharp border border-signature bg-black/40 px-1 py-0 text-inherit"
          onkeydown={(e) => {
            if (e.isComposing) return;
            if (e.key === "Enter") {
              e.preventDefault();
              commit_title();
            } else if (e.key === "Escape") {
              e.preventDefault();
              is_editing_title = false;
            }
          }}
          onblur={commit_title}
          onclick={(e) => e.stopPropagation()} />
      {:else}
        {story.title || "Untitled Story"}
      {/if}
    </h4>

    <span
      class={[
        "truncate type-data",
        story.state === "concluded" ? "text-yellow"
        : active ? "text-signature"
        : "text-frisk/75",
      ]}>
      {format_iso_date(story.last_played)}{story.state === "concluded" ? " · CONCLUDED"
      : active ? " · ACTIVE"
      : ""}
    </span>
  </div>

  {#if onrename || onexport || ondelete}
    <div
      class={[
        "pointer-events-auto relative z-20 flex shrink-0 items-center gap-tight transition-opacity duration-fast",
        is_editing_title ? "opacity-100" : (
          "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-has-focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
        ),
      ]}>
      {#if onrename && !is_editing_title}
        {@render CardAction("edit", "Edit Title", start_edit_title)}
      {/if}
      {#if onexport}
        {@render CardAction("download", "Save Story (.md)", () => onexport(story))}
      {/if}
      {#if ondelete}
        {@render CardAction("trash", "Delete Story", () => ondelete(story), true)}
      {/if}
    </div>
  {/if}

  <div
    aria-hidden="true"
    class={[
      "pointer-events-none absolute top-0 right-0 bottom-0 z-0 w-7/10 rounded-[inherit] mask-[linear-gradient(to_left,black_0%,black_20%,transparent_100%)] bg-cover bg-center opacity-15 transition-[width,opacity] duration-fast ease-in-out group-hover:w-4/5 group-hover:opacity-30",
      active && "w-4/5 opacity-30",
    ]}
    style:background-image={story.fractal_profile_picture ? `url(${story.fractal_profile_picture})` : undefined}
    style:background-color={story.fractal_profile_picture ? undefined : "var(--color-signature)"}>
  </div>
</div>
