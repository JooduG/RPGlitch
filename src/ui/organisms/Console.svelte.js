/**
 * @file src/ui/organisms/Console.svelte.js
 * ConsoleState: composer queue, ghostwriter abort lifecycle, and story actions
 * extracted from Console.svelte. The component keeps derived labels, audio
 * controls, and the $effect glue that drives this state.
 */
import { export_story_record, reset_database, stories } from "@data";
import { chrono_engine, generate_closing, generate_user_draft } from "@engine";
import { app, execution, session } from "@state";
import { download_markdown_file } from "@utils";
import { tick } from "svelte";

/** True for epilogue entries belonging to the currently active story. */
export function is_active_epilogue(entry) {
  return Boolean(entry?.meta?.is_epilogue && (entry.story_id === undefined || String(entry.story_id) === String(session.active_id)));
}

export class ConsoleState {
  value = $state(app.composer_draft);
  is_ghostwriting = $state(false);
  /** @type {string[]} */
  pending = $state([]);
  /** @type {HTMLTextAreaElement | undefined} */
  textarea = $state();
  show_end_story_modal = $state(false);
  is_ending_story = $state(false);
  is_exporting = $state(false);
  is_rewinding = $state(false);
  is_confirming_reset = $state(false);

  handled_ghostwrite_req = 0;
  ghostwrite_generation = 0;
  /** @type {AbortController | null} */
  ghostwrite_controller = null;
  is_draining = false;

  get send_blocked() {
    return execution.busy || execution.loading || app.control_panel_open;
  }

  adjust_height() {
    if (!this.textarea || CSS.supports("field-sizing", "content")) return;
    this.textarea.style.height = "auto";
    const next_height = Math.min(this.textarea.scrollHeight, 240);
    this.textarea.style.height = `${next_height}px`;
    this.textarea.style.overflowY = this.textarea.scrollHeight > 240 ? "auto" : "hidden";
  }

  async handle_send() {
    const text = this.value.trim();
    if (!text) return;

    this.value = "";
    await tick();
    this.adjust_height();

    if (this.send_blocked) {
      this.pending.push(text);
      return;
    }

    try {
      const accepted = await chrono_engine.send(text);
      if (!accepted) this.value = text;
    } catch (e) {
      console.error("Failed to send message:", e);
      this.value = text;
    }
  }

  async drain_pending_queue() {
    if (this.is_draining || this.send_blocked || this.pending.length === 0) return;
    this.is_draining = true;
    try {
      while (!this.send_blocked && this.pending.length > 0) {
        const accepted = await chrono_engine.send(this.pending[0]);
        if (accepted) this.pending.shift();
        else break;
      }
    } catch (e) {
      console.error("Failed to drain pending queue:", e);
    } finally {
      this.is_draining = false;
    }
  }

  handle_stop() {
    this.ghostwrite_generation += 1;
    this.handled_ghostwrite_req = app.ghostwrite_request;
    this.is_ghostwriting = false;
    this.ghostwrite_controller?.abort();
    this.ghostwrite_controller = null;
    chrono_engine.abort();
  }

  run_ghostwrite(request_id) {
    this.handled_ghostwrite_req = request_id;
    const my_generation = ++this.ghostwrite_generation;
    const previous_text = this.value;
    this.is_ghostwriting = true;
    this.value = "";

    const controller = new AbortController();
    this.ghostwrite_controller = controller;

    generate_user_draft(previous_text, { signal: controller.signal })
      .then((generated) => {
        if (my_generation !== this.ghostwrite_generation || controller.signal.aborted) return;
        this.value = generated?.trim() ? generated : previous_text;
      })
      .catch((error) => {
        if (my_generation !== this.ghostwrite_generation || controller.signal.aborted) return;
        console.error("Ghostwriter failed:", error);
        this.value = previous_text;
      })
      .finally(async () => {
        if (my_generation !== this.ghostwrite_generation) return;
        this.ghostwrite_controller = null;
        this.is_ghostwriting = false;
        await tick();
        this.adjust_height();
        this.drain_pending_queue();
      });
  }

  async handle_rewind() {
    if (this.is_rewinding || !session.active_id) return;
    this.is_rewinding = true;
    try {
      const epilogues = session.feed.filter(is_active_epilogue);
      for (const ep of epilogues) {
        if (ep?.id != null) await session.delete_entry(String(ep.id));
      }
      execution.phase = "idle";
      await stories.update(session.active_id, { is_concluded: 0, conclusion_status: null });
      await session.set_active(session.active_id);
    } catch (error) {
      console.error("[Rewind Error]", error);
    } finally {
      this.is_rewinding = false;
    }
  }

  async handle_export_story() {
    if (this.is_exporting || !session.active_id) return;
    this.is_exporting = true;
    try {
      const { markdown, filename } = await export_story_record(session.active_id, session.active_story);
      download_markdown_file(filename, markdown);
    } catch (error) {
      console.error("[Export Error]", error);
    } finally {
      this.is_exporting = false;
    }
  }

  async conclude_story(with_epilogue) {
    if (this.is_ending_story) return;
    this.is_ending_story = true;
    try {
      app.control_panel_open = false;
      if (with_epilogue) await generate_closing(session.active_id);
      if (session.active_id) {
        await stories.conclude(session.active_id);
        if (!with_epilogue) await chrono_engine.stop?.();
        await app.load_entities();
      }
    } catch (error) {
      console.error("[End Story Error]", error);
    } finally {
      this.is_ending_story = false;
      this.show_end_story_modal = false;
    }
  }

  async hard_reset() {
    await reset_database();
    setTimeout(() => window.location.reload(), 150);
  }
}
