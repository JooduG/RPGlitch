<script module>
  import { VISUAL_STYLES } from "@definitions";
  import { PALETTE, SIGNATURE_COLORS, to_style_dropdown_items } from "@utils";

  /** Returns OKLCH hue (0-360) for spectrum sorting; neutrals sort last. */
  function oklch_hue(color) {
    const match = /oklch\(\s*[\d.]+\s+([\d.]+)\s+([\d.]+)/.exec(String(color || ""));
    if (!match || Number(match[1]) === 0) return 361;
    return Number(match[2]);
  }

  const SPECTRUM_COLORS = Object.entries(PALETTE)
    .filter(([name]) => SIGNATURE_COLORS.includes(name))
    .sort(([, a], [, b]) => oklch_hue(a) - oklch_hue(b));

  const VISUAL_STYLE_OPTIONS = to_style_dropdown_items(VISUAL_STYLES, "none");
</script>

<script>
  /**
   * @file src/ui/organisms/VisualWing.svelte
   * Signature color, diffusion style, prompt authoring, and portrait generation wing for Profile.
   */
  import { Button, Icon, Label, Toggle, tooltip } from "@atoms";
  import { refine_image_prompt } from "@engine";
  import { visual_engine } from "@media";
  import { Dropdown, SourceField, TextField, WING_CONTAINER_CLASS } from "@molecules";
  import { fetch_image_prompt_parts, sanitize_visual_text } from "@simulation";
  import { session } from "@state";
  import { get_signature_label, PALETTE_CSS_VARIABLES } from "@utils";

  let { profile_state } = $props();

  function sync_modifiers() {
    if (!profile_state.char) return;
    if (!profile_state.char.modifiers) {
      profile_state.char.modifiers = { prompt: "", negative_prompt: "", flipped: false, profile_picture_seed: null, last_generated_seed: null };
      return;
    }
    const m = profile_state.char.modifiers;
    m.prompt ??= "";
    m.negative_prompt ??= "";
    m.flipped ??= false;
    if (m.profile_picture_seed === 0 || m.profile_picture_seed === undefined) m.profile_picture_seed = null;
    m.last_generated_seed ??= null;
  }

  sync_modifiers();
  $effect(sync_modifiers);

  let generate_error = $state("");

  const current_label = $derived(get_signature_label(profile_state.char));
  const is_prompt_busy = $derived(profile_state.busy_fields.has("generating-image") || profile_state.busy_fields.has("visual-prompt"));
  const prompt_value = $derived((profile_state.char?.modifiers?.prompt || "").trim());
  const has_prompt_text = $derived(prompt_value.length > 0 && !prompt_value.startsWith("http") && !prompt_value.startsWith("data:"));
  const is_creative_disabled = $derived(!profile_state.is_editing || is_prompt_busy);
  const story_visual_style = $derived(session.active_story?.visual_style ?? "none");

  async function handle_style_change(val) {
    if (!session.active_id || !session.active_story) return;
    await session.update_entity("story", session.active_id, { visual_style: typeof val === "string" ? val : "none" });
  }

  async function handle_creative_action() {
    if (profile_state.busy_fields.has("visual-prompt")) return;
    profile_state.busy_fields.add("visual-prompt");

    try {
      if (!prompt_value) {
        const { prompt, negative_prompt } = fetch_image_prompt_parts(profile_state.char, story_visual_style);
        profile_state.char.modifiers.prompt = prompt;
        if (negative_prompt) profile_state.char.modifiers.negative_prompt = negative_prompt;
        profile_state.mark_mutated();
      } else if (has_prompt_text) {
        const result = await refine_image_prompt(profile_state.char.modifiers.prompt, profile_state.char.type, profile_state.char, story_visual_style);
        if (!result) return;
        const positive = sanitize_visual_text(result.prompt || "").trim();
        const negative = sanitize_visual_text(result.negative_prompt || "").trim();

        if (!positive || positive.includes("_thought_process") || positive.trimStart().startsWith('{"_thought_process')) {
          console.warn("Envision returned no usable prose - draft kept");
        } else {
          profile_state.char.modifiers.prompt = positive;
          if (negative) profile_state.char.modifiers.negative_prompt = negative;
          profile_state.mark_mutated();
        }
      }
    } catch (err) {
      console.error("[VisualWing] Creative action failed:", err);
    } finally {
      profile_state.busy_fields.delete("visual-prompt");
    }
  }

  async function handle_generate() {
    if (profile_state.busy_fields.has("visual-prompt") || !has_prompt_text) return;

    generate_error = "";
    profile_state.busy_fields.add("visual-prompt");
    profile_state.busy_fields.add("generating-image");

    try {
      const m = profile_state.char.modifiers;
      const has_seed = m.profile_picture_seed !== null && m.profile_picture_seed !== undefined && m.profile_picture_seed !== "";
      const payload = await visual_engine.generate(prompt_value, {
        mode: profile_state.char?.type === "fractal" ? "story_scene" : "solo_entity",
        negative_prompt: m.negative_prompt || undefined,
        seed: has_seed ? Number(m.profile_picture_seed) : undefined,
      });

      if (payload?.image_url) {
        profile_state.char.profile_picture = payload.image_url;
        if (payload.metadata?.seed !== undefined) m.last_generated_seed = payload.metadata.seed;
        profile_state.mark_mutated();
      }
    } catch (err) {
      generate_error = /** @type {Error} */ (err).message || "Generation failed";
      console.error(`Generation failed: ${generate_error}`, err);
    } finally {
      profile_state.busy_fields.delete("visual-prompt");
      profile_state.busy_fields.delete("generating-image");
    }
  }

  function handle_source_field(info) {
    if (info.kind === "image" && info.data_url) {
      profile_state.setImage(info.data_url);
    } else if (info.kind === "error") {
      generate_error = info.message || "Unknown error";
      console.error(`Image failed: ${generate_error}`);
    }
  }
</script>

<div role="region" aria-label="Visual settings" class={WING_CONTAINER_CLASS} style:--color-signature="var(--color-frozen)">
  <Label>Signature Color</Label>

  <div class="isolate grid grid-cols-5 gap-tight">
    {#each SPECTRUM_COLORS as [name, hex] (name)}
      {@const color = PALETTE_CSS_VARIABLES[/** @type {keyof typeof PALETTE_CSS_VARIABLES} */ (hex)] || hex}
      <div
        class={[
          "relative aspect-square w-full rounded-tight bg-(--color-swatch-active) shadow-whisper transition-shadow duration-fast ease-out has-not-disabled:hover:z-20 has-not-disabled:hover:shadow-standard has-not-disabled:hover:brightness-125 has-not-disabled:active:scale-sink",
          current_label === name &&
            "z-20 scale-pulse cursor-default [box-shadow:0_0_calc(var(--spacing-unit)*5)_var(--color-swatch-active)] outline-[calc(var(--spacing-pixel)*3)] outline-offset-[calc(var(--spacing-pixel)*2)] outline-white brightness-110 outline-solid",
        ]}
        style:--color-swatch-active={color}>
        <Button
          square={true}
          cover={true}
          aria-label={name}
          actions={[tooltip]}
          onclick={() => {
            profile_state.char.signature_color = name;
            profile_state.mark_mutated();
          }}
          disabled={!profile_state.is_editing}
          variant="invisible" />
      </div>
    {/each}
  </div>

  <Label for="visual-style-select" class="pt-tight">Profile Picture Generation</Label>

  <div class="grid w-full grid-cols-[minmax(0,1fr)_6rem] items-stretch gap-tight">
    <Dropdown
      id="visual-style-select"
      value={session.active_story?.visual_style ?? "none"}
      items={VISUAL_STYLE_OPTIONS}
      label="Select Visual Style"
      matchWidth={false}
      dropdownWidth="w-80"
      align="start"
      disabled={!profile_state.is_editing || !session.active_story}
      onchange={(val) => handle_style_change(val)} />

    <div class="glass-input min-h-12">
      <input
        id="seed-input"
        type="number"
        bind:value={profile_state.char.modifiers.profile_picture_seed}
        disabled={!profile_state.is_editing || is_prompt_busy}
        oninput={() => profile_state.mark_mutated()}
        placeholder="Seed"
        class="h-full w-full [appearance:textfield] bg-transparent text-center font-mono outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
    </div>
  </div>

  <SourceField
    mode="image"
    bind:value={profile_state.char.modifiers.prompt}
    disabled={!profile_state.is_editing || is_prompt_busy}
    busy={is_prompt_busy}
    is_edit={profile_state.is_editing}
    placeholder="Image prompt, URL, or drop/paste an image here..."
    size="sm"
    data-active={profile_state.active_field?.key === "visual-prompt" ? true : undefined}
    oninput={() => profile_state.mark_mutated()}
    onfocus={() => profile_state.is_editing && profile_state.set_active_field("visual-prompt", "Image Prompt")}
    onblur={() => profile_state.set_active_field("", "")}
    on_source={handle_source_field}>
    {#snippet status()}
      <div class="flex items-center gap-tight">
        <span class="type-uppercase-label text-frisk">Positive Prompt</span>
        {#if generate_error}
          <span
            class="inline-flex items-center gap-tight rounded-full border border-red/15 bg-red/15 px-tight py-0.5 type-uppercase-label text-red"
            data-loading={is_prompt_busy}>
            <span>ERROR</span>
            <span class="text-frisk/60 opacity-80">{generate_error}</span>
          </span>
        {/if}
      </div>
    {/snippet}

    {#snippet header_actions()}
      {#if profile_state.is_editing}
        <div class="flex items-center gap-tight">
          <Button
            variant="invisible"
            size="small"
            square
            aria-label={has_prompt_text ? "Envision Prompt" : "Fetch Data"}
            actions={[tooltip]}
            onclick={handle_creative_action}
            onmousedown={(e) => e.preventDefault()}
            disabled={is_creative_disabled}>
            <Icon name={has_prompt_text ? "teardrop-fill-up" : "download"} class="size-icon-small" />
          </Button>

          {#if has_prompt_text}
            <Button
              variant="invisible"
              size="small"
              square
              aria-label="Generate Image"
              actions={[tooltip]}
              onclick={handle_generate}
              onmousedown={(e) => e.preventDefault()}
              disabled={is_creative_disabled}>
              <Icon name="camera" class="size-icon-small" />
            </Button>
          {/if}
        </div>
      {/if}
    {/snippet}
  </SourceField>

  <TextField
    data-active={profile_state.active_field?.key === "visual-negative-prompt" ? true : undefined}
    is_edit={profile_state.is_editing}
    busy={is_prompt_busy}
    bind:value={profile_state.char.modifiers.negative_prompt}
    placeholder="Negative prompt (avoid these)..."
    disabled={!profile_state.is_editing || is_prompt_busy}
    oninput={() => profile_state.mark_mutated()}
    onfocus={() => profile_state.is_editing && profile_state.set_active_field("visual-negative-prompt", "Negative Prompt")}
    onblur={() => profile_state.set_active_field("", "")}>
    {#snippet status()}
      <span class="type-uppercase-label text-frisk">Negative Prompt</span>
    {/snippet}
  </TextField>

  <Toggle
    label="Flip Image"
    bind:value={profile_state.char.modifiers.flipped}
    disabled={!profile_state.is_editing}
    onchange={() => profile_state.mark_mutated()} />
</div>
