<script>
  /**
   * @file src/ui/molecules/Dialog.svelte
   * Unified alert and confirmation dialog built on bits-ui AlertDialog and @atoms.
   */
  import { Backdrop, Button } from "@atoms";
  import { overlay_in, overlay_out } from "@media";
  import { resolve_ms } from "@utils";
  import { AlertDialog } from "bits-ui";

  let {
    title = "System Message",
    message = "",
    type = "alert",
    layer = "modal",
    open = $bindable(false),
    busy = false,
    confirm_label = "Confirm",
    cancel_label = "Cancel",
    on_confirm = () => {},
    on_cancel = () => {},
    footer = null,
  } = $props();

  let cancel_el = $state(null);

  const action = $derived(
    type === "confirm" ? { variant: /** @type {"danger"} */ ("danger"), label: confirm_label } : { variant: /** @type {"primary"} */ ("primary"), label: "OK" },
  );

  const duration_in = resolve_ms("--transition-duration-standard", 300);
  const duration_out = resolve_ms("--transition-duration-fast", 150);

  function handle_confirm() {
    if (busy) return;
    on_confirm();
    open = false;
  }

  function handle_cancel() {
    if (busy) return;
    on_cancel();
    open = false;
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (!open || footer || type === "confirm" || e.key !== "Enter" || e.shiftKey) return;
    const target = /** @type {HTMLElement} */ (e.target);
    if (target.tagName === "TEXTAREA" || target.tagName === "BUTTON" || target.tagName === "INPUT" || target.isContentEditable) return;
    e.preventDefault();
    handle_confirm();
  }} />

<AlertDialog.Root
  {open}
  onOpenChange={(next) => {
    if (!next) handle_cancel();
    else open = true;
  }}
  preventScroll={false}>
  <AlertDialog.Portal>
    <AlertDialog.Overlay forceMount>
      {#snippet child({ props: overlayProps, open: is_open })}
        {#if is_open}
          <Backdrop {...overlayProps} onclick={type === "confirm" ? undefined : handle_cancel} {layer} {busy}>
            <AlertDialog.Content
              forceMount
              onOpenAutoFocus={(e) => {
                if (type === "confirm" && cancel_el) {
                  e.preventDefault();
                  cancel_el.focus();
                }
              }}>
              {#snippet child({ props: contentProps })}
                <div
                  {...contentProps}
                  class={[
                    "pointer-events-auto relative isolate z-modal flex w-[90vw] cursor-default flex-col justify-between gap-standard overflow-hidden rounded-standard bg-frozen/30 p-standard backdrop-blur-mist transition-[filter] duration-standard before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-(--noise-url) before:opacity-10 before:mix-blend-overlay md:w-[calc(var(--spacing-grid-column-unit)*3)]",
                    busy && "pointer-events-none cursor-wait brightness-75 grayscale",
                  ]}
                  in:overlay_in={{ duration: duration_in }}
                  out:overlay_out={{ duration: duration_out }}>
                  <AlertDialog.Title class="m-0 p-0 text-left">
                    <h3>{title}</h3>
                  </AlertDialog.Title>

                  <AlertDialog.Description class="m-0 min-h-0 flex-1 p-0 text-left">
                    <p class="m-0 text-left type-body whitespace-pre-wrap text-frisk">
                      {message}
                    </p>
                  </AlertDialog.Description>

                  <div class="flex w-full justify-end gap-standard outline-none">
                    {#if footer}
                      {@render footer()}
                    {:else if type === "confirm"}
                      <AlertDialog.Cancel>
                        {#snippet child({ props: cancelProps })}
                          <span bind:this={cancel_el} tabindex="-1" class="inline-flex outline-none">
                            <Button {...cancelProps} variant="invisible" onclick={handle_cancel} label={cancel_label} disabled={busy} />
                          </span>
                        {/snippet}
                      </AlertDialog.Cancel>
                      <AlertDialog.Action>
                        {#snippet child({ props: actionProps })}
                          <Button
                            {...actionProps}
                            variant="danger"
                            class="bg-red! hover:bg-red! hover:brightness-110"
                            onclick={handle_confirm}
                            label={action.label}
                            disabled={busy} />
                        {/snippet}
                      </AlertDialog.Action>
                    {:else}
                      <AlertDialog.Action>
                        {#snippet child({ props: actionProps })}
                          <Button {...actionProps} variant={action.variant} onclick={handle_confirm} label={action.label} disabled={busy} />
                        {/snippet}
                      </AlertDialog.Action>
                    {/if}
                  </div>
                </div>
              {/snippet}
            </AlertDialog.Content>
          </Backdrop>
        {/if}
      {/snippet}
    </AlertDialog.Overlay>
  </AlertDialog.Portal>
</AlertDialog.Root>
