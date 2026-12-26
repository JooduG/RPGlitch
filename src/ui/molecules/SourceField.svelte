<script>
  /**
   * @file src/ui/molecules/SourceField.svelte
   * Multi-source ingestion molecule accepting dropped files, pasted URLs, and raw prose.
   */
  import { Button, Icon, tooltip } from "@atoms";
  import { LENGTH_THRESHOLDS } from "@config";
  import { blob_to_data_url, fetch_web, first_line_error, validate_image } from "@utils";
  import TextField from "./TextField.svelte";

  let {
    value = $bindable(""),
    image_data = $bindable(null),
    type = "character",
    mode = "import",
    disabled = false,
    busy = false,
    is_edit = true,
    placeholder = "Paste a URL, drop a .json / .png card or image, or type source text...",
    size = "md",
    field_class = "min-h-52",
    signature_color = "var(--color-frozen)",
    header_actions = null,
    status = null,
    decode_png_card = null,
    oninput = undefined,
    onfocus = undefined,
    on_source = () => {},
    ...rest
  } = $props();

  let is_fetching = $state(false);
  let fetched_from = $state("");
  let fetched_text = $state("");
  let is_dragging = $state(false);

  const trimmed = $derived(String(value ?? "").trim());
  const dropzone_disabled = $derived(is_fetching || disabled);
  const is_image_mode = $derived(mode === "image");
  const is_url = $derived(/^https?:\/\//i.test(trimmed));
  const is_image_url = $derived(/\.(png|jpe?g|webp|gif|avif|svg)([?#].*)?$/i.test(trimmed));
  const has_footer = $derived(is_edit && (Boolean(image_data) || (!is_image_mode && (Boolean(fetched_from) || Boolean(trimmed))) || is_url));

  $effect(() => {
    if (value !== fetched_text) fetched_from = "";
  });

  async function fetch_url() {
    if (!trimmed || is_fetching) return;
    is_fetching = true;
    try {
      if (is_image_mode || is_image_url) {
        const { data_url } = await fetch_web(trimmed, { as_image: true });
        image_data = data_url;
        if (is_image_mode) {
          on_source({ kind: "image", data_url, url: trimmed });
        } else {
          fetched_from = trimmed;
          fetched_text = "";
          value = "";
          on_source({ kind: "image", url: trimmed, name: trimmed.split("/").pop()?.split("?")[0] || trimmed });
        }
        return;
      }

      const { text } = await fetch_web(trimmed, { type });
      fetched_text = text;
      value = text;
      fetched_from = trimmed;
      on_source({ kind: "url", url: trimmed, chars: text.length });
    } catch (error) {
      console.error("[SourceField] Failed to fetch page:", error);
      on_source({ kind: "error", message: first_line_error(error, "Failed to fetch the page.") });
    } finally {
      is_fetching = false;
    }
  }

  /** @param {File} file */
  async function process_file(file) {
    if (!file) return;
    const lower_name = file.name.toLowerCase();
    try {
      if (!is_image_mode && (/\.(json|txt|md)$/.test(lower_name) || file.type.startsWith("text/"))) {
        value = await file.text();
        fetched_text = value;
        on_source({ kind: "file", name: file.name, chars: value.length });
        return;
      }

      await validate_image(file);
      const data_url = await blob_to_data_url(file);
      image_data = data_url;

      if (is_image_mode) {
        on_source({ kind: "image", data_url, name: file.name });
        return;
      }

      if (lower_name.endsWith(".png") && decode_png_card) {
        const text = decode_png_card(await file.arrayBuffer());
        if (text) {
          fetched_text = text;
          value = text;
        } else {
          on_source({ kind: "error", message: "No character data found inside PNG. The image was loaded, but you must manually paste the prompt." });
        }
      }

      on_source({ kind: "file", name: file.name });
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
    if (pasted && /^https?:\/\//i.test(pasted) && (is_image_mode || !trimmed)) {
      e.preventDefault();
      value = pasted;
      fetch_url();
    }
  }

  function trigger_browse() {
    if (dropzone_disabled) return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = is_image_mode ? "image/png,image/jpeg,image/webp,image/gif,image/avif" : ".json,.png,.jpg,.jpeg,.webp,.txt,.md";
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
    <Button
      variant="invisible"
      size="small"
      square
      aria-label={is_image_mode ? "Upload an image" : "Upload a file"}
      actions={[tooltip]}
      onclick={trigger_browse}
      disabled={dropzone_disabled}>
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
    aria-label={is_image_mode ? "Drop an image to set the portrait" : "Drop a file here"}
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
          <img
            src={image_data}
            alt={is_image_mode ? "Portrait" : "Import Avatar"}
            class="size-7 shrink-0 rounded-tight border border-white/10 object-cover shadow-standard" />
          <span class="shrink-0 type-uppercase-label text-frisk/80">{is_image_mode ? "Portrait" : "Avatar"}</span>
        {/if}
        {#if !is_image_mode && fetched_from}
          <span class="truncate type-data text-signature">{fetched_from}</span>
        {/if}
        {#if !is_image_mode && trimmed}
          <span class="shrink-0 type-data text-frozen">{value.length.toLocaleString()} / {LENGTH_THRESHOLDS.INGESTION.toLocaleString()} chars</span>
        {/if}
      </div>

      {#if is_url}
        <Button variant="secondary" size="small" onclick={fetch_url} disabled={dropzone_disabled}>
          {#if is_fetching}
            <span class="animate-pulse type-uppercase-label">Fetching...</span>
          {:else}
            <Icon name="fetch_url" class="size-3.5" />
            <span class="type-uppercase-label">{is_image_mode || is_image_url ? "Load Image" : "Fetch Page"}</span>
          {/if}
        </Button>
      {/if}
    </div>
  {/if}
</div>
