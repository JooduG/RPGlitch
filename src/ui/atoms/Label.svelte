<!-- src/ui/atoms/Label.svelte -->
<script>
  import { Label } from "bits-ui";

  let { class: className = "", disabled = false, children, onclick, ...rest } = $props();

  function handle_click(e) {
    if (disabled) return;
    if (rest.for) {
      const target = document.getElementById(rest.for);
      // Forward label clicks on dropdown triggers so they open instead of only focusing
      if (target && target.tagName === "BUTTON" && target.getAttribute("role") !== "switch") {
        e.preventDefault();
        requestAnimationFrame(() => {
          target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
          target.click();
        });
      }
    }
    onclick?.(e);
  }
  const label_class = $derived([
    "flex w-full items-center gap-standard text-left type-uppercase-label text-frisk/60",
    disabled ? "cursor-default" : "cursor-pointer",
    className,
  ]);
</script>

{#if rest.for}
  <Label.Root class={label_class} onclick={handle_click} {...rest}>
    {@render children?.()}
  </Label.Root>
{:else}
  <span class={label_class} onclick={handle_click} {...rest}>
    {@render children?.()}
  </span>
{/if}
