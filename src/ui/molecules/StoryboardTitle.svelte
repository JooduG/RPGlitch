<script>
  /**
   * @file src/ui/molecules/StoryboardTitle.svelte
   * Stateless prop-driven colored and editable story title shared by Storyboard and ChatBubble.
   */
  import { Icon, tooltip } from "@atoms";

  /**
   * @typedef {Object} TitlePart
   * @property {string} text
   * @property {string} [color]
   */

  /**
   * @typedef {Object} Props
   * @property {string} [title=""]
   * @property {TitlePart[]} [parts=[]]
   * @property {boolean} [editable=false]
   * @property {boolean} [is_custom=false]
   * @property {string} [custom_title=""]
   * @property {(new_text: string) => void} [oninput]
   * @property {() => void} [onreset]
   * @property {string} [class]
   */

  /** @type {Props} */
  let {
    title = "",
    parts = [],
    editable = false,
    is_custom = false,
    custom_title = "",
    oninput = undefined,
    onreset = undefined,
    class: className = "",
  } = $props();

  let is_focused = $state(false);
  let draft = $state("");
  /** @type {HTMLElement | undefined} */
  let edit_el = $state();

  let initial_draft = "";
  let is_cancelling = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let click_timer = null;

  const plain_text = $derived(is_custom ? custom_title : parts.map((p) => p.text).join(""));

  function clear_click_timer() {
    if (click_timer) {
      clearTimeout(click_timer);
      click_timer = null;
    }
  }

  function enter_edit() {
    clear_click_timer();
    if (is_focused) return;
    initial_draft = plain_text;
    draft = plain_text;
    is_cancelling = false;
    is_focused = true;
  }

  /** @param {MouseEvent} e */
  function handle_button_click(e) {
    if (e.detail === 0) {
      enter_edit();
      return;
    }
    if (e.detail >= 2) {
      clear_click_timer();
      return;
    }
    clear_click_timer();
    click_timer = setTimeout(() => {
      click_timer = null;
      enter_edit();
    }, 220);
  }

  $effect(() => {
    if (is_focused && edit_el) edit_el.focus();
  });

  $effect(() => () => clear_click_timer());

  function handle_input() {
    const cleaned = draft.replace(/\r?\n/g, " ");
    if (cleaned !== draft) draft = cleaned;
  }

  function handle_blur() {
    is_focused = false;
    if (is_cancelling) {
      is_cancelling = false;
      draft = initial_draft;
      return;
    }
    const cleaned = draft.replace(/\r?\n/g, " ").trim();
    if (!cleaned) {
      if (is_custom) onreset?.();
      return;
    }
    if (cleaned !== initial_draft.trim()) {
      oninput?.(cleaned);
    }
  }

  /** @param {KeyboardEvent} e */
  function handle_keydown(e) {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      edit_el?.blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      is_cancelling = true;
      draft = initial_draft;
      edit_el?.blur();
    }
  }

  /** @param {ClipboardEvent} e */
  function handle_paste(e) {
    e.preventDefault();
    const text = (e.clipboardData?.getData("text/plain") || "").replace(/\r?\n/g, " ");
    const selection = typeof window !== "undefined" ? window.getSelection() : null;
    if (edit_el && selection && selection.rangeCount > 0 && edit_el.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const node = document.createTextNode(text);
      range.insertNode(node);
      range.setStartAfter(node);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      draft = (edit_el.textContent || "").replace(/\r?\n/g, " ");
      return;
    }
    draft = text;
  }

  function handle_reset() {
    clear_click_timer();
    is_cancelling = false;
    is_focused = false;
    onreset?.();
  }
</script>

{#snippet PartSpans(is_display)}
  {#each parts as part, i (i)}
    {#if part.color}
      <span
        class={[
          "inline whitespace-nowrap text-signature",
          is_display ?
            "px-tight font-display [text-shadow:0_var(--spacing-pixel)_calc(var(--spacing-unit)*0.75)_var(--color-black),0_0_calc(var(--spacing-unit)*3)_oklch(from_var(--color-signature)_l_c_h/var(--opacity-whisper))]"
          : "px-1 text-shadow-[0_0_var(--spacing-unit)_var(--color-signature),0_0_calc(var(--spacing-unit)*4)_oklch(from_var(--color-signature)_l_c_h/var(--opacity-whisper))]",
        ]}
        style:--color-signature={part.color}>
        {part.text}
      </span>
    {:else}
      <span
        class={[
          "inline",
          is_display ?
            "px-tight font-display whitespace-normal text-shadow-[0_var(--spacing-pixel)_var(--spacing-pixel)_var(--color-black),0_0_var(--spacing-unit)_var(--color-black)]"
          : "px-1 text-shadow-[0_0_var(--spacing-unit)_var(--color-black)]",
        ]}>
        {part.text}
      </span>
    {/if}
  {/each}
{/snippet}

{#if editable}
  <h1
    style="/* stylelint-disable-line property-disallowed-list */ font-size: clamp(1.5rem, 6cqi, 5rem); margin: 0;"
    data-storyboard-title
    aria-label="Story Title"
    class={[
      "pointer-events-none z-sticky inline-block max-w-full text-center font-display font-standard text-balance transition-[background-color,box-shadow] duration-standard focus-within:rounded-tight focus-within:bg-black/20 focus-within:shadow-standard hover:rounded-tight hover:bg-white/5",
      className,
    ]}>
    {#if is_focused}
      <span
        bind:this={edit_el}
        contenteditable="plaintext-only"
        role="textbox"
        tabindex="0"
        aria-label="Story Title"
        class="pointer-events-auto inline-block min-w-8 cursor-text px-standard outline-none text-shadow-[0_var(--spacing-pixel)_var(--spacing-pixel)_var(--color-black),0_0_var(--spacing-unit)_var(--color-black)] focus-visible:rounded-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60"
        bind:textContent={draft}
        oninput={handle_input}
        onblur={handle_blur}
        onkeydown={handle_keydown}
        onpaste={handle_paste}></span>
    {:else}
      <button
        type="button"
        aria-label="Edit Story Title"
        {@attach tooltip({ text: "Click to edit · Double-click to regenerate" })}
        class="group/title pointer-events-auto m-0 inline cursor-text border-0 bg-transparent px-standard py-0 font-[inherit] text-[length:inherit] leading-[inherit] text-balance text-inherit outline-none select-none focus-visible:rounded-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        onclick={handle_button_click}
        ondblclick={handle_reset}>
        {#if is_custom}
          <span class="text-shadow-[0_var(--spacing-pixel)_var(--spacing-pixel)_var(--color-black),0_0_var(--spacing-unit)_var(--color-black)]">
            {custom_title}
          </span>
        {:else}
          {@render PartSpans(true)}
        {/if}
        <Icon
          name="edit"
          class="ml-[0.35em] inline-block size-[0.35em] translate-y-[-0.06em] align-middle text-frisk/60 opacity-0 transition-opacity duration-fast group-hover/title:opacity-70 group-focus-visible/title:opacity-70 [@media(hover:none)]:opacity-70" />
      </button>
    {/if}
  </h1>
{:else if title || parts.length > 0}
  <h1
    style="/* stylelint-disable-line property-disallowed-list */ font-size: clamp(1.75rem, 3.5vw, 2.75rem); margin: 0;"
    data-msg-title
    class={["w-full text-center font-display leading-[1.15] font-standard text-balance", className]}>
    {#if parts.length > 0}
      {@render PartSpans(false)}
    {:else}
      {title}
    {/if}
  </h1>
{/if}
