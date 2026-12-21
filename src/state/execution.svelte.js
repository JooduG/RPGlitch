/**
 * @file src/state/execution.svelte.js
 * Unified simulation execution state machine, LLM token streaming
 * and forced recovery (Rank 3, state).
 */

/**
 * @typedef {"idle" | "generating" | "locked"} ExecutionPhase
 */

/**
 * @typedef {"ai" | "system" | "fractal" | "user" | string | null} TurnRole
 */

/**
 * @typedef {Object} GeneratingEntity
 * @property {"ai" | "fractal" | "user" | "system" | null} [type]
 * @property {string | null} [name]
 * @property {string | null} [avatar]
 * @property {string | null} [color]
 */

export class ExecutionStore {
  /** @type {ExecutionPhase} */
  phase = $state("idle");

  /** @type {TurnRole} */
  role = $state(null);

  intent_active = $state(false);
  loading = $state(false);

  /** @type {GeneratingEntity} */
  generating_entity = $state({ type: null, name: null, avatar: null, color: null });

  /** @type {{ active: boolean, content: string, node_id: string | null, role: TurnRole, abort_controller: AbortController | null }} */
  stream = $state({ active: false, content: "", node_id: null, role: "ai", abort_controller: null });

  /** @type {Set<() => void>} */
  interrupt_listeners = new Set();

  /**
   * True when actively generating, holding an intent lock, or initializing.
   */
  get busy() {
    return this.phase === "generating" || this.intent_active || this.loading;
  }

  /**
   * Transitions state machine to active generation.
   * @param {TurnRole} [role="ai"]
   */
  start_generation(role = "ai") {
    this.phase = "generating";
    this.role = role;
  }

  /**
   * Concludes active generation cycle and returns phase to idle.
   */
  complete() {
    this.phase = "idle";
    this.role = null;
    this.generating_entity = { type: null, name: null, avatar: null, color: null };
  }

  lock() {
    this.phase = "locked";
  }

  unlock() {
    this.phase = "idle";
  }

  /**
   * Initializes an active LLM stream for a node and role.
   * @param {string | null} id
   * @param {TurnRole} [role="ai"]
   */
  start_stream(id, role = "ai") {
    this.stream.active = true;
    this.stream.content = "";
    this.stream.node_id = id;
    this.stream.role = role;
  }

  /**
   * Appends a streamed chunk.
   * @param {string} chunk
   */
  update_stream(chunk) {
    this.stream.content += chunk;
  }

  /**
   * Concludes the active stream and resets stream fields.
   */
  end_stream() {
    this.stream.active = false;
    this.stream.content = "";
    this.stream.node_id = null;
    this.stream.role = "ai";
  }

  /**
   * Concludes the active generation cycle and its stream in one step.
   */
  finish_generation() {
    this.complete();
    this.end_stream();
  }

  /**
   * Aborts the in-flight request via AbortController.
   */
  interrupt() {
    if (this.stream.abort_controller) {
      try {
        this.stream.abort_controller.abort();
      } catch (error) {
        console.error("[ExecutionStore] Failed to abort streaming:", error);
      }
    }
    this.notify_interrupt_listeners();
  }

  /**
   * Registers a listener invoked whenever generation is interrupted.
   * @param {() => void} listener
   */
  add_interrupt_listener(listener) {
    this.interrupt_listeners.add(listener);
  }

  /**
   * Removes a previously registered interrupt listener.
   * @param {() => void} listener
   */
  remove_interrupt_listener(listener) {
    this.interrupt_listeners.delete(listener);
  }

  /**
   * Invokes every registered interrupt listener. Listener failures are
   * isolated so one bad listener cannot block interruption of the rest.
   */
  notify_interrupt_listeners() {
    for (const listener of this.interrupt_listeners) {
      try {
        listener();
      } catch (error) {
        console.error("[ExecutionStore] Interrupt listener failed:", error);
      }
    }
  }

  /**
   * Forcefully recovers execution state from a frozen or hung condition.
   * Resets all synchronous state fields before aborting in-flight work.
   * @param {string} reason
   */
  recover(reason) {
    console.warn("[Watchdog] Detected frozen simulation state - force-recovering.", {
      reason,
      phase: this.phase,
      intent_active: this.intent_active,
      loading: this.loading,
      streaming_active: this.stream.active,
    });

    const controller = this.stream.abort_controller;
    this.intent_active = false;
    this.loading = false;
    this.stream.abort_controller = null;
    this.finish_generation();

    if (controller) {
      try {
        controller.abort();
      } catch (error) {
        console.error("[ExecutionStore] Failed to abort streaming during recover:", error);
      }
    }
    this.notify_interrupt_listeners();
  }
}

export const execution = new ExecutionStore();
