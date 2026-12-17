<script>
  /**
   * @file src/ui/organisms/DevWing.svelte
   * Developer telemetry inspector wing for entity dynamics and raw JSON inspection.
   */
  import { Accordion } from "@atoms";
  import { embedder } from "@media";
  import { format_datetime } from "@utils";

  let { profile_state } = $props();
</script>

<div
  role="region"
  aria-label="Developer telemetry"
  class="flex w-full animate-[wing-item-slide-down_var(--motion-elastic)_forwards] flex-col gap-standard rounded-standard bg-frozen/30 p-standard backdrop-blur-mist"
  style:--color-signature="var(--color-dev)">
  <Accordion label="View JSON Data">
    <div class="terminal-box max-h-60 overflow-y-auto bg-black/10 p-standard">
      <pre class="m-0 type-data whitespace-pre-wrap">{JSON.stringify(profile_state.char, null, 2)}</pre>
    </div>
  </Accordion>

  <div class="flex flex-col gap-tight">
    <div class="flex justify-between gap-standard">
      <span class="type-uppercase-label text-signature opacity-60">Embeddings:</span>
      <span class="type-data text-frisk" title={embedder.last_error || ""}>
        {embedder.status}{embedder.status === "warming" && embedder.progress != null ? ` (${embedder.progress}%)` : ""}{embedder.last_error ?
          ` (${embedder.last_error})`
        : ""}
      </span>
    </div>
    <div class="flex justify-between gap-standard">
      <span class="type-uppercase-label text-signature opacity-60">Born:</span>
      <span class="type-data text-frisk">{format_datetime(profile_state.char?.created_at)}</span>
    </div>
    <div class="flex justify-between gap-standard">
      <span class="type-uppercase-label text-signature opacity-60">Sync:</span>
      <span class="type-data text-frisk">{format_datetime(profile_state.char?.updated_at)}</span>
    </div>
  </div>
</div>
