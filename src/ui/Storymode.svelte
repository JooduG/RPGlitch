<script>
  import { Button, ScrollArea } from "@atoms";
  import { TIMING_MS } from "@config";
  import { capture_story_image, chrono_engine, is_ai_vs_ai_active, run_mock, toggle_ai_vs_ai } from "@engine";
  import { item_in, motion } from "@media";
  import { CardSkeleton, Dialog } from "@molecules";
  import { ChatBubble, DevBubble, ImageBubble } from "@organisms";
  import { canonicalize_role, is_telemetry_meta } from "@simulation";
  import { app, execution, session } from "@state";
  import { onDestroy, tick } from "svelte";

  const AUTO_SCROLL_SLACK = 24;
  const WHEEL_IGNORE_SELECTOR = "[data-modal-layer], [data-dropdown-menu]";

  const is_image_only = (entry) =>
    Array.isArray(entry?.attachments) && entry.attachments.length > 0 && !(typeof entry?.text === "string" && entry.text.trim().length > 0);

  // --- FEED & MESSAGE STATE ---
  let pinned_message_id = $state(null);
  let editing_id = $state(null);
  let show_delete_confirm = $state(false);
  let delete_target_id = $state(null);
  let pending_deletes = $state({});

  const is_active_turn = $derived(execution.phase === "generating" || execution.stream.active);
  const active_turn_role = $derived(
    execution.stream.active ? execution.stream.role
    : execution.phase === "generating" ? canonicalize_role(execution.role)
    : execution.role,
  );

  const active_turn_name = $derived(
    execution.generating_entity?.name ||
      (active_turn_role === "ai" ? session.active_ai?.name || app.selected_ai?.name
      : active_turn_role === "fractal" ? session.active_fractal?.name || app.selected_fractal?.name
      : ""),
  );

  // Screen-reader completion announcer: the streaming node itself stays silent
  // (aria-busy on the feed region); one polite status line announces the
  // finished turn without ever stealing focus from the composer.
  let turn_announcement = $state("");
  let announcement_suffix = false;
  let was_active_turn = false;
  let active_turn_announcement_name = "";

  $effect(() => {
    const active = is_active_turn;
    if (active && !was_active_turn) {
      active_turn_announcement_name = active_turn_name || "";
    }
    if (!active && was_active_turn) {
      announcement_suffix = !announcement_suffix;
      const name = active_turn_announcement_name || active_turn_name || "Reply";
      turn_announcement = `${name} finished.${announcement_suffix ? " " : ""}`;
      active_turn_announcement_name = "";
    }
    was_active_turn = active;
  });

  const visible_feed = $derived.by(() => {
    const list = session.feed.filter((entry) => {
      if (!app.settings.dev_mode && entry.role === "system") return false;
      if (
        entry.busy ||
        entry.role === "system" ||
        entry.attachments?.length ||
        entry.meta?.is_prologue ||
        entry.meta?.is_epilogue ||
        is_telemetry_meta(entry.meta)
      ) {
        return true;
      }
      return typeof entry.text === "string" && entry.text.trim().length > 0;
    });

    if (is_active_turn && execution.stream.active) {
      const active_id = execution.stream.node_id ?? "temp";
      const stream_role = execution.generating_entity?.type ?? active_turn_role ?? "ai";
      if (stream_role !== "system" && !list.some((entry) => entry.id === active_id || entry.meta?.id === active_id)) {
        list.push({
          id: active_id,
          text: execution.stream.content ?? "",
          role: stream_role,
          character_name: active_turn_name ?? "",
          created_at: Date.now(),
          busy: true,
          meta: { is_prologue: execution.stream.role === "fractal" },
        });
      }
    }
    return list;
  });

  // --- SCROLLING & VIEWPORT INTEGRATION ---
  /** @type {HTMLElement | null} */
  let viewport_el = $state(null);
  let user_scrolled_up = $state(false);
  let follow_raf = 0;
  let is_programmatic_scroll = false;

  function cancel_follow() {
    if (follow_raf) {
      cancelAnimationFrame(follow_raf);
      follow_raf = 0;
    }
  }

  function snap_to_bottom() {
    if (!viewport_el) return;
    cancel_follow();
    is_programmatic_scroll = true;
    viewport_el.scrollTop = viewport_el.scrollHeight - viewport_el.clientHeight;
    is_programmatic_scroll = false;
  }

  function start_follow() {
    if (!viewport_el || app.settings.auto_scroll === false || user_scrolled_up || follow_raf) return;
    const ease_follow = () => {
      follow_raf = 0;
      if (!viewport_el || app.settings.auto_scroll === false || user_scrolled_up) return;
      const target = viewport_el.scrollHeight - viewport_el.clientHeight;
      const diff = target - viewport_el.scrollTop;
      if (Math.abs(diff) < 0.5) return;
      is_programmatic_scroll = true;
      if (motion.is_reduced) {
        viewport_el.scrollTop = target;
        is_programmatic_scroll = false;
        return;
      }
      viewport_el.scrollTop += diff * 0.25;
      is_programmatic_scroll = false;
      follow_raf = requestAnimationFrame(ease_follow);
    };
    follow_raf = requestAnimationFrame(ease_follow);
  }

  // Viewport lifecycle observers (scroll, wheel-anywhere, resize, DOM growth) - mounted once per viewport
  $effect(() => {
    const vp = viewport_el;
    if (!vp) return;

    let last_scroll_top = vp.scrollTop;

    const on_scroll = () => {
      const now_top = vp.scrollTop;
      if (is_programmatic_scroll) {
        last_scroll_top = now_top;
        return;
      }
      const moving_up = now_top < last_scroll_top - 1;
      last_scroll_top = now_top;
      if (moving_up) {
        cancel_follow();
        user_scrolled_up = true;
      } else if (vp.scrollHeight - now_top - vp.clientHeight <= AUTO_SCROLL_SLACK) {
        user_scrolled_up = false;
      }
    };

    const on_user_pointer_or_touch = () => {
      cancel_follow();
    };

    const is_inside_scrollable = (node) => {
      for (let el = node; el instanceof Element && el !== document.documentElement; el = el.parentElement) {
        if (el.classList.contains("scroll-area-viewport")) return true;
        if (el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.tagName === "INPUT") return true;
        const { overflowY } = getComputedStyle(el);
        if ((overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") && el.scrollHeight > el.clientHeight) return true;
      }
      return false;
    };

    const on_wheel = (e) => {
      if (!(e.target instanceof Element) || e.deltaY === 0) return;
      if (e.deltaY < 0) {
        cancel_follow();
        user_scrolled_up = true;
      }
      if (is_inside_scrollable(e.target) || e.target.closest(WHEEL_IGNORE_SELECTOR)) return;
      const dy =
        e.deltaMode === 1 ? e.deltaY * 16
        : e.deltaMode === 2 ? e.deltaY * vp.clientHeight
        : e.deltaY;
      vp.scrollTop += dy;
    };

    const on_vp_wheel = (e) => {
      if (e.deltaY < 0) {
        cancel_follow();
        user_scrolled_up = true;
      }
    };

    const ro = new ResizeObserver(() => {
      if (!user_scrolled_up) start_follow();
    });
    const mo = new MutationObserver(() => {
      if (!user_scrolled_up) start_follow();
    });

    vp.addEventListener("scroll", on_scroll, { passive: true });
    vp.addEventListener("wheel", on_vp_wheel, { passive: true });
    vp.addEventListener("touchstart", on_user_pointer_or_touch, { passive: true });
    vp.addEventListener("pointerdown", on_user_pointer_or_touch, { passive: true });
    vp.addEventListener("load", start_follow, true);
    window.addEventListener("wheel", on_wheel, { passive: true });
    ro.observe(vp);
    if (vp.firstElementChild) ro.observe(vp.firstElementChild);
    mo.observe(vp, { childList: true, subtree: true, characterData: true });

    tick().then(snap_to_bottom);

    return () => {
      vp.removeEventListener("scroll", on_scroll);
      vp.removeEventListener("wheel", on_vp_wheel);
      vp.removeEventListener("touchstart", on_user_pointer_or_touch);
      vp.removeEventListener("pointerdown", on_user_pointer_or_touch);
      vp.removeEventListener("load", start_follow, true);
      window.removeEventListener("wheel", on_wheel);
      ro.disconnect();
      mo.disconnect();
      cancel_follow();
    };
  });

  let last_snapped_story_id = null;
  let prev_feed_len = 0;
  let prev_stream_active = false;

  // Lightweight reactive scroll triggers (never recreates observers)
  $effect(() => {
    if (app.settings.auto_scroll && viewport_el) tick().then(snap_to_bottom);
  });

  $effect(() => {
    const story_id = session.active_id;
    const feed_len = visible_feed.length;
    const stream_active = execution.stream.active;
    void execution.stream.content;
    const pending = app.begin_story_pending;
    if (!viewport_el) return;

    if (story_id != null && feed_len > 0 && last_snapped_story_id !== story_id) {
      last_snapped_story_id = story_id;
      user_scrolled_up = false;
      prev_feed_len = feed_len;
      prev_stream_active = stream_active;
      tick().then(() => requestAnimationFrame(snap_to_bottom));
      return;
    }

    if (feed_len > prev_feed_len) {
      const newest = visible_feed[feed_len - 1];
      if (newest?.role === "user") user_scrolled_up = false;
    }
    const stream_just_ended = prev_stream_active && !stream_active;
    prev_feed_len = feed_len;
    prev_stream_active = stream_active;

    tick().then(
      pending ? snap_to_bottom
      : stream_just_ended || !user_scrolled_up ? start_follow
      : undefined,
    );
  });

  onDestroy(() => {
    if (follow_raf) cancelAnimationFrame(follow_raf);
    for (const pending of Object.values(pending_deletes)) clearTimeout(pending.timer);
  });

  // --- DELETE & EDIT OPERATIONS ---
  function request_delete(id) {
    if (!id) return;
    delete_target_id = id;
    show_delete_confirm = true;
  }

  function execute_delete() {
    const id = delete_target_id;
    if (id == null) return;
    delete_target_id = null;

    if (pending_deletes[id]) clearTimeout(pending_deletes[id].timer);

    const timer = setTimeout(async () => {
      const { [id]: _, ...rest } = pending_deletes;
      pending_deletes = rest;
      await session.delete_entry(String(id));
    }, TIMING_MS.INTERACTION);

    pending_deletes = { ...pending_deletes, [id]: { timer, expires_at: Date.now() + TIMING_MS.INTERACTION } };
  }

  function undo_delete(id) {
    const pending = pending_deletes[id];
    if (!pending) return;
    clearTimeout(pending.timer);
    const { [id]: _, ...rest } = pending_deletes;
    pending_deletes = rest;
  }

  async function handle_save_edit(id, updated_text) {
    await session.edit_entry(String(id), updated_text);
    editing_id = null;
  }

  function resolve_sender_name(entry, role) {
    if (entry.character_name) return entry.character_name;
    if (role === "ai") return session.active_ai?.name || app.selected_ai?.name || "";
    if (role === "system") return "SYSTEM";
    return "";
  }

  const fire_capture = (options) => () => void capture_story_image(options).catch(() => {});

  function build_storymode_actions(type) {
    const actions = [];
    if (type === "ai") {
      actions.push({
        label: "Generate AI Character Image",
        icon: "camera",
        disabled: execution.busy,
        handler: fire_capture({ subject: "ai", kind: "character" }),
      });
    } else if (type === "user") {
      actions.push({
        label: "Generate User Persona Image",
        icon: "camera",
        disabled: execution.busy,
        handler: fire_capture({ subject: "user", kind: "character" }),
      });
    } else {
      const ai_name = session.active_ai?.name || "the AI character";
      const user_name = session.active_user?.name || "the user persona";
      actions.push(
        { label: "Generate Fractal Image", icon: "camera", disabled: execution.busy, handler: fire_capture({ subject: "fractal", kind: "fractal" }) },
        {
          label: "Generate Story Image",
          icon: "paintbrush",
          disabled: execution.busy,
          handler: fire_capture({ subject: "fractal", prompt: `A scene featuring both ${ai_name} and ${user_name} together`, kind: "story" }),
        },
      );
    }

    if (app.settings.dev_mode) {
      const ai_vs_ai_active = is_ai_vs_ai_active();
      actions.push(
        { label: "Mock Message", icon: "play", disabled: execution.busy, handler: () => run_mock(type) },
        {
          label: ai_vs_ai_active ? "Stop AI vs AI" : "AI vs AI Auto-Play",
          icon: ai_vs_ai_active ? "octagon" : "refresh",
          disabled: execution.busy && !ai_vs_ai_active,
          handler: () => toggle_ai_vs_ai(),
        },
      );
    }

    return actions;
  }
</script>

<Dialog
  type="confirm"
  bind:open={show_delete_confirm}
  title="Delete Entry?"
  message="Delete this log entry? It will be removed in 5 seconds unless you undo."
  confirm_label="Delete"
  on_confirm={execute_delete} />

<div
  role="region"
  aria-label="Story feed"
  aria-busy={!app.entities_loaded || is_active_turn}
  class={[
    "relative z-10 flex h-full min-h-0 flex-col justify-center overflow-hidden",
    app.viewport.mobile ? "inset-auto col-span-full row-3 items-center" : "col-start-2 col-end-12 row-start-1 row-end-13 items-center",
  ]}>
  <div role="status" aria-live="polite" class="sr-only">{turn_announcement}</div>
  {#if !app.entities_loaded}
    <CardSkeleton />
  {:else}
    <ScrollArea data-id="storymode-scroll-area" bind:viewport_ref={viewport_el} fixed_scrollbar allow_overflow_x class="h-full min-h-80 w-full flex-1">
      {#each visible_feed as entry (entry.meta?.id ?? entry.id)}
        {@const role = canonicalize_role(entry.role)}
        {@const timestamp = entry.created_at ? new Date(entry.created_at) : new Date()}
        {#if pending_deletes[entry.id]}
          <div
            class={[
              "relative flex w-full p-standard transition duration-fast",
              entry.role === "user" ? "justify-end pr-grid-column-unit" : "justify-start pl-grid-column-unit",
            ]}
            in:item_in={{ duration: 200 }}>
            <div class="w-[calc(var(--spacing-grid-column-unit)*5)]">
              <div
                role="status"
                style:--color-signature="var(--color-dev)"
                class="glass-panel relative flex w-full items-center justify-between gap-standard overflow-hidden rounded-standard px-5 py-3.5 text-whisper text-frisk">
                <div class="flex items-center gap-tight">
                  <span class="h-2 w-2 animate-pulse rounded-full bg-signature shadow-glow"></span>
                  <span class="type-data text-frisk/80">Entry removed</span>
                </div>
                <Button variant="secondary" size="small" onclick={() => undo_delete(entry.id)}>Undo</Button>
                <span
                  aria-hidden="true"
                  class="absolute inset-x-0 bottom-0 h-px origin-left bg-signature"
                  style="animation: undo-countdown-shrink {TIMING_MS.INTERACTION}ms linear forwards;"></span>
              </div>
            </div>
          </div>
        {:else if is_telemetry_meta(entry.meta)}
          <div data-entry-id={entry.id} class="w-full shrink-0" in:item_in={{ duration: 200 }}>
            <DevBubble meta={entry.meta} {timestamp} />
          </div>
        {:else if is_image_only(entry)}
          <div data-entry-id={entry.id} class="w-full shrink-0" in:item_in={{ duration: 200 }}>
            <ImageBubble id={entry.id} sender={role} character_name={resolve_sender_name(entry, role)} attachments={entry.attachments} />
          </div>
        {:else}
          <div
            data-entry-id={entry.id}
            class={[
              "w-full shrink-0",
              entry.meta?.is_prologue && "message--prologue",
              entry.meta?.is_prologue && app.begin_story_pending && !motion.is_reduced && "prologue-awaiting-flight",
            ]}
            in:item_in={{ duration: entry.meta?.is_prologue ? 0 : 300 }}>
            <ChatBubble
              id={entry.id}
              text={entry.text}
              sender={role}
              character_name={resolve_sender_name(entry, role)}
              {timestamp}
              on_delete={() => request_delete(entry.id)}
              on_regenerate={() => chrono_engine.retry()}
              on_continue={() => chrono_engine.continue(entry.id)}
              on_edit={() => (editing_id = entry.id)}
              is_editing={editing_id != null && String(editing_id) === String(entry.id)}
              on_save={(new_text) => entry.id && handle_save_edit(entry.id, new_text)}
              on_cancel={() => (editing_id = null)}
              meta={entry.meta}
              busy={entry.busy}
              is_locked={Boolean(entry.meta?.caretaken?.length)}
              get_entity_actions={build_storymode_actions}
              is_pinned={pinned_message_id != null && String(pinned_message_id) === String(entry.id)}
              on_toggle_pin={() => {
                const key = String(entry.id);
                pinned_message_id = pinned_message_id === key ? null : key;
              }} />
          </div>
        {/if}
      {/each}

      {#if visible_feed.length === 0 && !execution.busy}
        <div
          class="flex h-full flex-col items-center justify-center gap-standard p-standard text-center text-frozen [&>p]:max-w-[calc(var(--spacing-grid-column-unit)*8)]">
          <p>Establishing context stream... If the screen remains black, please check your network or AI plugin settings.</p>
          <Button variant="primary" onclick={() => chrono_engine.retry()} label="Retry Connection" />
        </div>
      {/if}

      <!-- Spacer for Console overlap -->
      <div class="h-[calc(var(--spacing-grid-row-unit)*2)] w-full shrink-0" aria-hidden="true"></div>
    </ScrollArea>
  {/if}
</div>
