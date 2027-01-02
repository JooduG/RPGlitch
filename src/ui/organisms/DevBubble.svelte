<script module>
  /**
   * @file src/ui/organisms/DevBubble.svelte
   * DEVMODE system telemetry card (STORY_START, CONTINUUM_FORMATION).
   */
  import { FIELDS } from "@definitions";

  // Telemetry meta passes quadrant names ("eternal", "present", "future", "past"), not field keys.
  const quadrant_icon = (q) => (FIELDS[q] || FIELDS[`${q}_physical`])?.icon;
  import { parse_tagged_fields as parse_bracket_entries } from "@simulation";

  function resolve_entity_name(key, runtime) {
    const map = {
      AI_CHARACTER: () => runtime?.active_ai?.name || "AI CHARACTER",
      USER_PERSONA: () => runtime?.active_user?.name || "USER PERSONA",
      FRACTAL: () => runtime?.active_fractal?.name || "FRACTAL",
      ai: () => runtime?.active_ai?.name || "AI CHARACTER",
      user: () => runtime?.active_user?.name || "USER PERSONA",
      fractal: () => runtime?.active_fractal?.name || "FRACTAL",
    };
    if (map[key]) return map[key]();
    return String(key ?? "");
  }

  function get_telemetry_label(meta) {
    if (meta?.type === "STORY_START") return "Simulation initiated";
    if (meta?.type === "CONTINUUM_FORMATION") {
      const raw = String(meta.target ?? "ENTITY").toUpperCase();
      return `Caretaker turn: ${raw}${meta.turns_count ? ` from ${meta.turns_count} turns` : ""}`;
    }
    return "System telemetry";
  }

  function clean_text_debris(text) {
    if (text == null) return "";
    return String(text)
      .trim()
      .replace(/^[\s,;]+|[\s,;]+$/g, "")
      .replace(/,(\s*,)+/g, ",")
      .trim();
  }
</script>

<script>
  import { Icon } from "@atoms";
  import { Accordion } from "@atoms";
  import { FeedShell, MacroText } from "@molecules";
  import { app, session } from "@state";
  import { format_time_label } from "@utils";

  let { meta = {}, timestamp = new Date() } = $props();

  const time_label = $derived(format_time_label(timestamp));
  const telemetry_card_label = $derived(meta ? get_telemetry_label(meta) : "");

  function extract_bracket_items(raw) {
    if (!raw || typeof raw !== "string") return [];
    const trimmed = raw.trim();
    if (!trimmed) return [];
    const entries = parse_bracket_entries(trimmed);
    if (!entries.length) return [{ key: "", value: trimmed }];
    return entries
      .filter((e) => e.visibility !== "hide")
      .map((e) => ({ key: String(e.key || "").toUpperCase(), value: String(e.value ?? "").trim() }))
      .filter((it) => it.key || it.value);
  }
</script>

{#snippet temporal_quadrant(label, items, isMuted = false)}
  {const chip_items = $derived(
    (Array.isArray(items) ? items : [items])
      .filter(Boolean)
      .map((it) =>
        typeof it === "string" ? { key: "", value: it }
        : it.key !== undefined || it.value !== undefined ? { key: it.key || "", value: it.value ?? "" }
        : { key: "", value: it.content || it.directive || "" },
      )
      .filter((it) => clean_text_debris(it.value)),
  )}
  {#if chip_items.length > 0}
    <div
      class={[
        "flex gap-standard rounded-sharp border-l-2 px-3 py-tight type-data",
        isMuted ? "border-l-frozen bg-black/20" : "border-l-signature bg-black/40",
      ]}>
      <span class={["inline-flex w-28 shrink-0 items-center gap-1.5 uppercase", isMuted ? "text-frisk/60" : "text-signature"]}>
        <Icon name={quadrant_icon(label.toLowerCase().startsWith("past") ? "past" : label.toLowerCase())} class="size-3.5 shrink-0" />
        {label}
      </span>
      <div class={["flex flex-1 flex-wrap gap-tight", isMuted ? "text-frisk/80" : "text-frisk"]}>
        {#each chip_items as item, i (i)}
          {#if item.key}
            <span class="inline-flex max-w-full items-baseline gap-tight rounded-sharp bg-white/5 px-2.5 py-1">
              <span class="shrink-0 type-uppercase-label text-signature">{item.key}</span>
              <span class="min-w-0 text-frisk">
                <MacroText text={item.value} entities={session.display_entities} on_select={(ent) => app.open_profile(ent)} />
              </span>
            </span>
          {:else}
            <div class="w-full">
              <MacroText text={item.value} entities={session.display_entities} on_select={(ent) => app.open_profile(ent)} />
            </div>
          {/if}
        {/each}
      </div>
    </div>
  {/if}
{/snippet}

<FeedShell
  signature_color="var(--color-dev)"
  outer_class="justify-center"
  test_id="dev-bubble"
  panel_class="w-[calc(var(--spacing-grid-column-unit)*6)] overflow-hidden rounded-sharp">
  {#snippet header()}
    {#if telemetry_card_label}
      <div class="flex min-h-10 items-center gap-tight px-standard py-tight type-uppercase-label text-signature">
        <span class="size-1.5 shrink-0 animate-pulse rounded-full bg-signature shadow-glow"></span>
        <span class="min-w-0 translate-y-px truncate">{telemetry_card_label}</span>
        <span class="ml-auto shrink-0 translate-y-px type-data text-white/40">{time_label}</span>
      </div>
    {/if}
  {/snippet}

  <div class="flex flex-col gap-standard p-standard">
    {#if meta.type === "STORY_START"}
      <p class="type-data text-frisk/80">The simulation engine has anchored a new narrative sequence.</p>
    {:else}
      {#if meta.type === "CONTINUUM_FORMATION"}
        <p class="type-data text-frisk/60">
          Updated brackets merged into {resolve_entity_name(meta.target, session) || String(meta.target || "target entity")}’s profile fields.
        </p>
        <div class="flex flex-col gap-tight">
          {@render temporal_quadrant("ETERNAL", extract_bracket_items(meta.eternal))}
          {@render temporal_quadrant("PRESENT", extract_bracket_items(meta.present))}
          {@render temporal_quadrant("FUTURE", extract_bracket_items(meta.future))}
          {@render temporal_quadrant("PAST", extract_bracket_items(meta.past))}
        </div>
      {/if}

      <Accordion label="View Raw Data" json={meta} />
    {/if}
  </div>
</FeedShell>
