/**
 * @file src/utils/async.js
 * Bounded worker queues, single-flight LLM priority gate, abort signal composition,
 * exponential backoff retries, and concurrency-aware circuit breaking.
 */

import { LLM_PRIORITY, PATIENCE_POLICY, TIMING_MS } from "@config";

// 1. Global LLM Priority Gate

/** Foreground turns outrank background consolidation/optics jobs. */
// (LLM_PRIORITY lives in @config)

/** @type {any} */
let active_job = null;
/** @type {AbortController | null} */
let active_controller = null;
let active_priority = 0;
/** @type {Array<any>} */
const gate_waiting = [];
let sequence = 0;
/** @type {ReturnType<typeof setTimeout> | null} */
let preempt_timer = null;

function clear_preempt_timer() {
  if (preempt_timer !== null) {
    clearTimeout(preempt_timer);
    preempt_timer = null;
  }
}

function release_slot(job) {
  if (active_job !== job) return;
  active_job = null;
  active_controller = null;
  active_priority = 0;
  clear_preempt_timer();
  pump();
}

function preempt_active() {
  const job = active_job;
  if (!job || !active_controller) return;
  active_controller.abort();
  const controller = active_controller;
  clear_preempt_timer();
  preempt_timer = setTimeout(() => {
    if (active_job === job && active_controller === controller) {
      preempt_timer = null;
      release_slot(job);
    } else {
      preempt_timer = null;
    }
  }, TIMING_MS.INTERACTION);
}

function pump() {
  if (active_job) {
    const foreground_waiting = gate_waiting.some((job) => job.priority >= LLM_PRIORITY.FOREGROUND);
    if (active_priority < LLM_PRIORITY.FOREGROUND && foreground_waiting) preempt_active();
    return;
  }

  if (gate_waiting.length === 0) return;

  gate_waiting.sort((a, b) => b.priority - a.priority || a.seq - b.seq);
  const job = gate_waiting.shift();
  if (!job) return;

  const controller = new AbortController();
  active_job = job;
  active_controller = controller;
  active_priority = job.priority;

  Promise.resolve()
    .then(() => job.run(controller.signal))
    .then(
      (value) => {
        release_slot(job);
        job.resolve(value);
      },
      (error) => {
        release_slot(job);
        job.reject(error);
      },
    );
}

/**
 * Enqueues an LLM generation under the single-flight global priority gate.
 * @template T
 * @param {(signal: AbortSignal) => Promise<T>} run
 * @param {number | "foreground" | "background"} [priority="foreground"]
 * @returns {Promise<T>}
 */
export function enqueue_llm_job(run, priority = "foreground") {
  const numeric_priority =
    typeof priority === "number" ? priority
    : priority === "background" ? LLM_PRIORITY.BACKGROUND
    : LLM_PRIORITY.FOREGROUND;
  return new Promise((resolve, reject) => {
    gate_waiting.push({ run, priority: numeric_priority, seq: sequence++, resolve, reject });
    pump();
  });
}

/**
 * Resets global LLM gate state for isolated test suites.
 * Test hook: only the test suite calls this; production code never resets the gate.
 */
export function reset_queue_for_testing() {
  if (active_controller) {
    active_controller.abort();
  }
  clear_preempt_timer();
  active_job = null;
  active_controller = null;
  active_priority = 0;
  // Reject (never strand) jobs still waiting in the queue.
  const stranded = gate_waiting.splice(0, gate_waiting.length);
  for (const job of stranded) {
    job.reject(new Error("LLM queue reset during testing."));
  }
  sequence = 0;
}

// 2. Abort Signals & Circuit Breaker

/**
 * Merges two optional `AbortSignal` instances into a single signal.
 * @param {AbortSignal | undefined | null} caller
 * @param {AbortSignal | undefined | null} secondary
 * @returns {AbortSignal | undefined}
 */
export function merge_abort_signals(caller, secondary) {
  if (!caller) return secondary || undefined;
  if (!secondary) return caller;
  if (caller.aborted) return caller;
  if (secondary.aborted) return secondary;
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.any === "function") {
    return AbortSignal.any([caller, secondary]);
  }
  const controller = new AbortController();
  const relay = (event) => {
    caller.removeEventListener("abort", relay);
    secondary.removeEventListener("abort", relay);
    controller.abort(event?.target?.reason);
  };
  caller.addEventListener("abort", relay, { once: true });
  secondary.addEventListener("abort", relay, { once: true });
  return controller.signal;
}

/**
 * Concurrency-aware circuit breaker (`CLOSED` -> `OPEN` -> `HALF_OPEN`).
 */
export class CircuitBreaker {
  /** @type {"CLOSED" | "OPEN" | "HALF_OPEN"} */
  #state = "CLOSED";
  #failure_count = 0;
  #success_count = 0;
  #last_failure_time = 0;
  #active_count = 0;
  /** @type {Array<{ fn: () => Promise<any>, resolve: (value: any) => void, reject: (error: any) => void }>} */
  #queue = [];
  /** @type {number} Fencing token: reset() increments it so completions from pre-reset in-flight work cannot move fresh counters. */
  #generation = 0;

  /**
   * @param {{ failure_threshold?: number, success_threshold?: number, recovery_timeout?: number, max_concurrent?: number }} [options={}]
   */
  constructor(options = {}) {
    this.failure_threshold = options.failure_threshold ?? PATIENCE_POLICY.HARD_LIMIT;
    this.success_threshold = options.success_threshold ?? PATIENCE_POLICY.SOFT_LIMIT;
    this.recovery_timeout = options.recovery_timeout ?? TIMING_MS.STEP;
    this.max_concurrent = options.max_concurrent ?? PATIENCE_POLICY.HARD_LIMIT;
  }

  get state() {
    return this.#state;
  }

  get is_closed() {
    return this.#state === "CLOSED";
  }

  get is_open() {
    return this.#state === "OPEN";
  }

  get is_half_open() {
    return this.#state === "HALF_OPEN";
  }

  get active_count() {
    return this.#active_count;
  }

  reset() {
    this.#state = "CLOSED";
    this.#failure_count = 0;
    this.#success_count = 0;
    this.#last_failure_time = 0;
    this.#generation += 1;
    const pending = this.#queue.splice(0, this.#queue.length);
    for (const item of pending) {
      item?.reject(new Error("Circuit breaker reset. Dropping queued request."));
    }
  }

  /**
   * @template T
   * @param {() => Promise<T>} fn
   * @returns {Promise<T>}
   */
  async execute(fn) {
    this.#evaluate_state();
    if (this.is_open) {
      throw new Error("Circuit breaker is OPEN. Service is temporarily unavailable.");
    }

    return new Promise((resolve, reject) => {
      this.#queue.push({ fn, resolve, reject, generation: this.#generation });
      this.#process_queue();
    });
  }

  async #process_queue() {
    if (this.#active_count >= this.max_concurrent || this.#queue.length === 0) return;

    if (this.is_open) {
      while (this.#queue.length > 0) {
        this.#queue.shift()?.reject(new Error("Circuit breaker opened. Dropping queued request."));
      }
      return;
    }

    const item = this.#queue.shift();
    if (!item) return;

    this.#active_count += 1;
    try {
      const result = await item.fn();
      this.#on_success(item.generation);
      item.resolve(result);
    } catch (error) {
      this.#on_failure(item.generation);
      item.reject(error);
    } finally {
      this.#active_count -= 1;
      this.#process_queue();
    }
  }

  #on_success(generation) {
    if (generation !== this.#generation) return;
    this.#failure_count = 0;
    if (!this.is_half_open) return;
    this.#success_count += 1;
    if (this.#success_count >= this.success_threshold) {
      this.#state = "CLOSED";
      this.#success_count = 0;
    }
  }

  #on_failure(generation) {
    if (generation !== this.#generation) return;
    this.#failure_count += 1;
    this.#last_failure_time = Date.now();
    if (this.is_half_open || this.#failure_count >= this.failure_threshold) {
      this.#state = "OPEN";
    }
  }

  #evaluate_state() {
    if (this.is_open && Date.now() - this.#last_failure_time > this.recovery_timeout) {
      this.#state = "HALF_OPEN";
      this.#success_count = 0;
    }
  }
}
