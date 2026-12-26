<script>
  /**
   * @file src/ui/atoms/Button.svelte
   * Multi-variant interactive button atom built on bits-ui Button.Root.
   */
  import { Button } from "bits-ui";
  import { onDestroy } from "svelte";

  /** @type {{ label?: string, children?: import("svelte").Snippet, variant?: "primary" | "secondary" | "danger" | "invisible" | "bare", size?: "small" | "md" | "lg", busy?: boolean, disabled?: boolean, cover?: boolean, square?: boolean, flank?: boolean, class?: any, actions?: any[], [key: string]: any }} */
  let {
    label = "",
    children = null,
    variant = "primary",
    size = "md",
    busy = false,
    disabled = false,
    cover = false,
    square = false,
    flank = false,
    class: className = "",
    actions = [],
    ...rest
  } = $props();

  /** @type {HTMLButtonElement | null} */
  let element = $state(null);
  /** @type {Map<Function, { result: any, param: any }>} */
  const mounted_actions = new Map();

  const size_class = $derived(
    variant === "bare" || cover ? ""
    : square ?
      size === "small" ?
        "size-4 p-0"
      : "size-12 p-0"
    : size === "small" ? "h-8 px-tight"
    : size === "lg" ? "h-12 px-standard"
    : "h-10 px-standard",
  );

  // Reconcile actions by function identity so array literals don't tear down active tooltips/animations
  $effect(() => {
    const el = element;
    if (!el) return;

    const entries = actions.map((act) => (Array.isArray(act) ? { fn: act[0], param: act[1] } : { fn: act, param: undefined }));
    const active_fns = new Set(entries.map((e) => e.fn));

    for (const [fn, record] of mounted_actions) {
      if (!active_fns.has(fn)) {
        record.result?.destroy?.();
        mounted_actions.delete(fn);
      }
    }

    for (const { fn, param } of entries) {
      const existing = mounted_actions.get(fn);
      if (existing) {
        if (existing.param !== param) {
          existing.param = param;
          existing.result?.update?.(param);
        }
      } else {
        mounted_actions.set(fn, { result: fn(el, param), param });
      }
    }
  });

  onDestroy(() => {
    for (const record of mounted_actions.values()) record.result?.destroy?.();
    mounted_actions.clear();
  });
</script>

<Button.Root
  bind:ref={element}
  disabled={disabled || busy}
  type="button"
  class={[
    variant !== "bare" && [
      "pointer-events-auto inline-flex cursor-pointer items-center justify-center gap-tight rounded-tight border border-solid border-transparent type-interact text-white no-underline shadow-whisper select-none focus-visible:outline focus-visible:outline-offset-1 focus-visible:outline-white active:scale-sink disabled:pointer-events-none disabled:transform-none disabled:opacity-30 disabled:shadow-none disabled:grayscale data-[kinetic=true]:active:scale-100 [&_.icon]:pointer-events-none",
      !cover && "relative",
      size_class,
    ],
    !flank &&
      variant !== "bare" &&
      "transition-[background-color,color,box-shadow,transform,filter,border-color] duration-fast ease-out data-[kinetic=true]:transition-[background-color,color,box-shadow,filter,border-color]",
    !flank && variant === "primary" && "bg-frozen hover:bg-signature",
    !flank && variant === "secondary" && "bg-signature hover:brightness-125",
    !flank && variant === "danger" && "bg-frozen hover:bg-red",
    !flank && variant === "invisible" && "bg-transparent text-frozen shadow-none! hover:bg-transparent hover:text-frisk hover:brightness-125",
    variant === "bare" && "border-none bg-transparent p-0 outline-none",
    square && variant !== "bare" && "aspect-square shrink-0",
    cover && variant !== "bare" && "absolute inset-0 z-10 h-full min-h-0 w-full rounded-[inherit] border-none bg-transparent p-0 shadow-none!",
    busy && "brightness-90 grayscale-30",
    flank &&
      variant !== "bare" &&
      "border-none bg-transparent text-frisk opacity-60 shadow-none! transition-[transform,color,opacity] duration-fast ease-out hover:scale-lift hover:opacity-100 data-[kinetic=true]:hover:scale-100 [&_svg]:fill-frisk [&_svg]:transition-colors [&_svg]:duration-fast [&_svg]:disabled:fill-gunmetal",
    className,
  ]}
  aria-busy={busy}
  {...rest}>
  {#if children}
    {@render children()}
  {:else}
    {label}
  {/if}
</Button.Root>
