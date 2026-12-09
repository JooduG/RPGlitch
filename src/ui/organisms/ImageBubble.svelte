<script>
  /**
   * @file src/ui/organisms/ImageBubble.svelte
   * Standalone feed image row rendering zoomable images, loading Shimmer,
   * failed Retry/Remove controls, and the mini 3-card candidate picker trigger.
   */
  import { Button, Icon, Shimmer } from "@atoms";
  import { resolve_image_resolution } from "@simulation";
  import { session } from "@state";
  import { get_signature_color } from "@utils";
  import { close_regenerate, image_picker, open_image_preview, open_picker, regenerate_image } from "./ImagePreview.svelte.js";

  let { id = "", sender = "ai", character_name = "", attachments = [] } = $props();

  const is_fractal = $derived(sender === "fractal");

  const entity = $derived(session.resolve_feed_entity(sender, character_name));

  const signature_color = $derived(get_signature_color(entity, sender === "system" ? "var(--color-frozen)" : "var(--color-gunmetal)"));

  const get_src = (att) => (typeof att === "string" ? att : att?.src || "");

  function get_container_style(attachment, regenerate_key) {
    const fallback_mode = (image_picker.regenerating_key === regenerate_key && image_picker.last_mode) || (is_fractal ? "story_scene" : "story_character");
    const { width, height } = resolve_image_resolution(attachment, fallback_mode);
    const box_h = 480;
    const box_w = Math.round((box_h * width) / height);
    return `height: ${box_h}px; width: ${box_w}px; max-width: 100%; max-height: 60dvh; aspect-ratio: ${width} / ${height};`;
  }

  function build_preview_options(attachment, attach_idx) {
    const opts = typeof attachment === "string" ? { src: attachment, metadata: {} } : { ...attachment, metadata: attachment.metadata || {} };
    opts.signature_color = signature_color;
    if (id) {
      opts.on_delete = () => session.delete_attachment(String(id), attach_idx);
      opts.on_regenerate = () =>
        regenerate_image({
          prompt: opts.metadata.prompt || "A cinematic scene portrait",
          negative_prompt: opts.metadata.negative_prompt,
          mode: opts.metadata.mode || (is_fractal ? "story_scene" : "story_character"),
          log_id: id,
          attach_idx,
          signature_color,
          regenerate_count: opts.metadata.regenerate_count || 0,
        });
    }
    return opts;
  }
</script>

{#if attachments.length > 0}
  <div class="relative flex w-full justify-center p-standard" style:--color-signature={signature_color} data-testid="image-bubble">
    {#each attachments as attachment, attach_idx (get_src(attachment) || attach_idx)}
      {@const src = get_src(attachment)}
      {@const regenerate_key = `${id}:${attach_idx}`}
      {@const container_style = get_container_style(attachment, regenerate_key)}
      {@const preview_options = build_preview_options(attachment, attach_idx)}
      {@const is_failed = typeof attachment === "object" && Boolean(attachment?.metadata?.failed)}

      {#if image_picker.hasError(regenerate_key)}
        <div class="flex flex-col items-center justify-center gap-tight rounded-tight border border-red/50 bg-red/20 p-standard" style={container_style}>
          <Icon name="octagon" class="size-8 text-red/80" />
          <p class="text-center text-small text-red">{image_picker.error}</p>
          <div class="flex items-center gap-tight">
            {#if preview_options.on_regenerate}
              <Button
                variant="bare"
                onclick={preview_options.on_regenerate}
                class="rounded-tight border border-red/40 bg-red/40 px-3 py-1 type-interact text-red transition-colors hover:border-red/70 hover:text-white">
                Retry
              </Button>
            {/if}
            <Button
              variant="bare"
              onclick={close_regenerate}
              class="rounded-tight border border-red/30 px-3 py-1 type-interact text-red/70 transition-colors hover:border-red/60 hover:text-white">
              Dismiss
            </Button>
          </div>
        </div>
      {:else if image_picker.isRegenerating(regenerate_key)}
        <div
          class="relative flex flex-col items-center justify-center gap-standard overflow-hidden rounded-tight border border-signature/30 bg-chalk/50"
          style={container_style}>
          <Shimmer color="var(--color-signature,var(--color-dev))" />
        </div>
      {:else if image_picker.isReady(regenerate_key)}
        <Button
          variant="bare"
          class="group relative flex cursor-pointer flex-col items-center justify-center gap-standard overflow-hidden rounded-tight border border-signature/30 bg-chalk/50 shadow-standard transition-colors duration-standard hover:border-signature/80 hover:bg-chalk/80 hover:shadow-glow hover:shadow-signature/25"
          style={container_style}
          onclick={() => open_picker()}
          aria-label="Select image from candidates">
          <div class="relative h-16 w-24 transition-transform duration-standard group-hover:scale-pulse">
            <div
              class="absolute bottom-0 left-1/2 h-12 w-8 origin-bottom -translate-x-1/2 -rotate-18 rounded-sharp border-2 border-signature/35 bg-signature/10 shadow-whisper transition duration-standard group-hover:-translate-x-7 group-hover:-rotate-25 group-hover:border-signature/60 group-hover:bg-signature/25">
            </div>
            <div
              class="absolute bottom-0 left-1/2 z-1 h-12 w-8 origin-bottom -translate-x-1/2 rotate-0 rounded-sharp border-2 border-signature/60 bg-signature/20 shadow-standard transition duration-standard group-hover:-translate-y-1 group-hover:scale-pulse group-hover:border-signature/80 group-hover:bg-signature/35">
            </div>
            <div
              class="absolute bottom-0 left-1/2 h-12 w-8 origin-bottom -translate-x-1/2 rotate-18 rounded-sharp border-2 border-signature/35 bg-signature/10 shadow-whisper transition duration-standard group-hover:translate-x-3 group-hover:rotate-25 group-hover:border-signature/60 group-hover:bg-signature/25">
            </div>
          </div>
          <div class="flex items-center gap-tight transition-transform duration-fast group-hover:scale-lift">
            <span class="type-uppercase-label text-signature transition-colors duration-fast group-hover:text-white"> Click to select </span>
            <Icon name="chevron_right" class="size-3.5 text-signature transition duration-fast group-hover:translate-x-0.5 group-hover:text-white" />
          </div>
        </Button>
      {:else if is_failed}
        {@const raw_err = String(attachment?.metadata?.error || "")
          .split(/\r?\n/)[0]
          .replace(/\s+/g, " ")
          .trim()}
        <div
          class="relative flex flex-col items-center justify-center gap-tight overflow-hidden rounded-tight border border-red/50 bg-red/25 p-standard"
          style={container_style}>
          <Icon name="octagon" class="size-8 text-red/80" />
          <p class="text-center text-whisper font-bold text-red">Image generation failed</p>
          <p class="text-center type-data text-red/70">
            {raw_err ?
              raw_err.length > 120 ?
                `${raw_err.slice(0, 117)}...`
              : raw_err
            : "The image service timed out. Retry or remove."}
          </p>
          <div class="flex items-center gap-tight">
            {#if preview_options.on_regenerate}
              <Button
                variant="bare"
                onclick={preview_options.on_regenerate}
                class="rounded-tight border border-red/40 bg-red/40 px-3 py-1 type-interact text-red transition-colors hover:border-red/70 hover:text-white">
                Retry
              </Button>
            {/if}
            {#if preview_options.on_delete}
              <Button
                variant="bare"
                onclick={preview_options.on_delete}
                class="rounded-tight border border-red/30 px-3 py-1 type-interact text-red/70 transition-colors hover:border-red/60 hover:text-white">
                Remove
              </Button>
            {/if}
          </div>
        </div>
      {:else if src && !image_picker.isRegenerating(regenerate_key)}
        <Button
          variant="bare"
          class="mx-auto block w-fit overflow-hidden rounded-tight border border-signature/30 bg-chalk/50 transition-[filter] duration-200 hover:brightness-110"
          onclick={() => open_image_preview(preview_options)}
          aria-label="View Attachment">
          <img {src} alt="Attachment {attach_idx + 1}" class="mx-auto max-h-120 w-auto max-w-full cursor-zoom-in rounded-tight object-contain" />
        </Button>
      {:else}
        <div
          class="relative flex flex-col items-center justify-center gap-standard overflow-hidden rounded-tight border border-signature/30 bg-chalk/50"
          style={container_style}>
          <Shimmer color="var(--color-signature,var(--color-dev))" />
        </div>
      {/if}
    {/each}
  </div>
{/if}
