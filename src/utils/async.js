/**
 * @file src/utils/async.js
 * Bounded worker queues, single-flight LLM queue, exponential backoff
 * retries, and concurrency-aware circuit breaking.
 */

import { PATIENCE_POLICY, TIMING_MS } from "@config";

// 1. Global LLM Queue (single-flight FIFO)

/**
 * Single-flight FIFO queue for LLM generations. A job that has started runs
 * to completion, failure, or its caller's own abort — the queue never
 * interrupts, preempts, or force-releases in-flight work. Later jobs simply
 * wait their turn: once a generation has begun, its tokens are already
 * spent and the only remaining act is waiting for the provider to answer.
 */
/** @type {any} */
let active_job = null;
/** @type {Array<any>} */
const gate_waiting = [];

function release_slot(job) {
  if (active_job !== job) return;
  active_job = null;
  pump();
}

function pump() {
  if (active_job || gate_waiting.length === 0) return;

  const job = gate_waiting.shift();
  if (!job) return;
  active_job = job;

  Promise.resolve()
    .then(() => job.run())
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
 * Enqueues an LLM generation under the single-flight FIFO queue.
 * The job starts only when the queue is idle, and from that moment nothing
 * in the queue can stop it — it ends by completing, failing, or by its own
 * caller-supplied abort signal (the user's Stop button).
 * @template T
 * @param {() => Promise<T>} run
 * @returns {Promise<T>}
 */
export function enqueue_llm_job(run) {
  return new Promise((resolve, reject) => {
    gate_waiting.push({ run, resolve, reject });
    pump();
  });
}

// 2. Circuit Breaker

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
