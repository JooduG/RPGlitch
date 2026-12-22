import { beforeEach, describe, expect, it, vi } from "vitest";
import { CircuitBreaker, enqueue_llm_job, reset_queue_for_testing } from "./async.js";

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

describe("llm priority gate", () => {
  it("preempts background jobs when foreground queues", async () => {
    reset_queue_for_testing();
    let bg_aborted = false;
    const bg = enqueue_llm_job(
      (signal) =>
        new Promise((_, reject) => {
          signal.addEventListener("abort", () => {
            bg_aborted = true;
            reject(new Error("preempted"));
          });
        }),
      "background",
    );
    bg.catch(() => {});
    await tick(5);
    await expect(enqueue_llm_job(async () => "fg-wins")).resolves.toBe("fg-wins");
    expect(bg_aborted).toBe(true);
    reset_queue_for_testing();
  });
});

describe("CircuitBreaker", () => {
  /** @type {CircuitBreaker} */
  let breaker;

  beforeEach(() => {
    breaker = new CircuitBreaker({ failure_threshold: 2, success_threshold: 1, recovery_timeout: 50, max_concurrent: 2 });
  });

  it("trips OPEN at threshold and recovers HALF_OPEN -> CLOSED after timeout", async () => {
    expect(breaker.state).toBe("CLOSED");
    expect(breaker.is_closed).toBe(true);

    const fail_fn = vi.fn().mockRejectedValue(new Error("fail"));
    await expect(breaker.execute(fail_fn)).rejects.toThrow("fail");
    await expect(breaker.execute(fail_fn)).rejects.toThrow("fail");
    expect(breaker.is_open).toBe(true);
    await expect(breaker.execute(fail_fn)).rejects.toThrow("Circuit breaker is OPEN");

    await tick(60);
    await expect(breaker.execute(vi.fn().mockResolvedValue("fixed"))).resolves.toBe("fixed");
    expect(breaker.is_closed).toBe(true);
  });

  it("limits concurrent executions to max_concurrent", async () => {
    let peak_active = 0;
    const task = async () => {
      peak_active = Math.max(peak_active, breaker.active_count);
      await tick(20);
      return "ok";
    };
    const results = await Promise.all([breaker.execute(task), breaker.execute(task), breaker.execute(task)]);
    expect(results).toEqual(["ok", "ok", "ok"]);
    expect(peak_active).toBeLessThanOrEqual(2);
  });

  it("ignores completions from work that was in flight across a reset", async () => {
    let release_gate;
    const gate = new Promise((resolve) => (release_gate = resolve));
    const inflight = breaker
      .execute(async () => {
        await gate;
        throw new Error("pre-reset failure");
      })
      .catch(() => "rejected");
    await tick(5);
    breaker.reset();
    release_gate();
    await inflight;
    // failure_threshold is 2: the fenced pre-reset failure must not count, so
    // one fresh failure leaves the breaker CLOSED and work still runs.
    await expect(breaker.execute(vi.fn().mockRejectedValue(new Error("fresh")))).rejects.toThrow("fresh");
    expect(breaker.is_closed).toBe(true);
    await expect(breaker.execute(vi.fn().mockResolvedValue("ok"))).resolves.toBe("ok");
  });
});
