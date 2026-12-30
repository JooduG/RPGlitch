<script>
  /**
   * @file src/ui/molecules/SourceField.svelte
   * Image ingestion molecule accepting dropped/pasted image files and image URLs.
   */
  import { Button, Icon, tooltip } from "@atoms";
  import { blob_to_data_url, fetch_web, first_line_error, validate_image } from "@utils";
  import TextField from "./TextField.svelte";

  let {
    value = $bindable(""),
    image_data = $bindable(null),
    disabled = false,
    busy = false,
    is_edit = true,
    placeholder = "Image prompt, URL, or drop/paste an image here...",
    size = "md",
    field_class = "min-h-52",
    signature_color = "var(--color-frozen)",
    header_actions = null,
    status = null,
    oninput = undefined,
    onfocus = undefined,
    on_source = () => {},
    ...rest
  } = $props();

  let is_fetching = $state(false);
  let is_dragging = $state(false);

  const trimmed = $derived(String(value ?? "").trim());
  const dropzone_disabled = $derived(is_fetching || disabled);
  const is_url = $derived(/^https?:\/\//i.test(trimmed));
  const has_footer = $derived(is_edit && (Boolean(image_data) || is_url));

  async function fetch_url() {
    if (!trimmed || is_fetching) return;
    is_fetching = true;
    try {
      const { data_url } = await fetch_web(trimmed);
      image_data = data_url;
      on_source({ kind: "image", data_url, url: trimmed });
    } catch (error) {
      console.error("[SourceField] Failed to fetch image:", error);
      on_source({ kind: "error", message: first_line_error(error, "Failed to fetch the image.") });
    } finally {
      is_fetching = false;
    }
  }

  /** @param {File} file */
  async function process_file(file) {
    if (!file) return;
    try {
      await validate_image(file);
      const data_url = await blob_to_data_url(file);
      image_data = data_url;
      on_source({ kind: "image", data_url, name: file.name });
    } catch (error) {
      console.error("[SourceField] Failed to process file:", error);
      on_source({ kind: "error", message: first_line_error(error, "Failed to process file.") });
    }
  }

  /** @param {ClipboardEvent} e */
  function handle_paste(e) {
    const file = e.clipboardData?.files?.[0];
    if (file) {
      e.preventDefault();
      process_file(file);
      return;
    }
    const pasted = e.clipboardData?.getData("text")?.trim() || "";
    if (pasted && /^https?:\/\//i.test(pasted)) {
      e.preventDefault();
      value = pasted;
      fetch_url();
    }
  }

  function trigger_browse() {
    if (dropzone_disabled) return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp,image/gif,image/avif";
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) process_file(file);
      input.value = "";
    };
    input.click();
  }
</script>

{#snippet merged_header_actions()}
  <div class="flex items-center gap-tight">
    <Button variant="invisible" size="small" square aria-label="Upload an image" actions={[tooltip]} onclick={trigger_browse} disabled={dropzone_disabled}>
      <Icon name="upload" class="size-icon-small" />
    </Button>
    {#if header_actions}
      {@render header_actions()}
    {/if}
  </div>
{/snippet}

<div class={["flex flex-col", has_footer && "gap-tight"]}>
  <div
    role="group"
    aria-label="Drop an image to set the portrait"
    class={["rounded-tight transition duration-fast", is_dragging && "ring-2 ring-signature/70", dropzone_disabled && "pointer-events-none opacity-60"]}
    ondragover={(e) => {
      if (dropzone_disabled) return;
      e.preventDefault();
      is_dragging = true;
    }}
    ondragleave={(e) => {
      if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
      is_dragging = false;
    }}
    ondrop={(e) => {
      if (dropzone_disabled) return;
      e.preventDefault();
      is_dragging = false;
      const file = e.dataTransfer?.files?.[0];
      if (file) process_file(file);
    }}>
    <TextField
      {is_edit}
      {size}
      bind:value
      {placeholder}
      {signature_color}
      disabled={dropzone_disabled}
      busy={busy || is_fetching}
      class={field_class}
      {oninput}
      {onfocus}
      onpaste={handle_paste}
      {status}
      header_actions={merged_header_actions}
      {...rest} />
  </div>

  {#if has_footer}
    <div class="flex items-center justify-between gap-tight">
      <div class="flex min-w-0 items-center gap-tight">
        {#if image_data}
          <img src={image_data} alt="Portrait" class="size-7 shrink-0 rounded-tight object-cover shadow-standard" />
          <span class="shrink-0 type-uppercase-label text-frisk/80">Portrait</span>
        {/if}
      </div>

      {#if is_url}
        <Button variant="secondary" size="small" onclick={fetch_url} disabled={dropzone_disabled}>
          {#if is_fetching}
            <span class="animate-pulse type-uppercase-label">Fetching...</span>
          {:else}
            <Icon name="fetch_url" class="size-3.5" />
            <span class="type-uppercase-label">Load Image</span>
          {/if}
        </Button>
      {/if}
    </div>
  {/if}
</div>
