import { beforeEach, describe, expect, it, vi } from "vitest";
import { CircuitBreaker, enqueue_llm_job } from "./async.js";

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

describe("llm queue (single-flight FIFO)", () => {
  it("never interrupts a started job; later jobs wait their turn", async () => {
    const order = [];
    let release_first;
    const first_gate = new Promise((resolve) => {
      release_first = resolve;
    });
    const first = enqueue_llm_job(async () => {
      order.push("first-start");
      await first_gate;
      order.push("first-end");
      return "first-done";
    });
    await tick(5);
    const second = enqueue_llm_job(async () => {
      order.push("second-run");
      return "second-done";
    });
    await tick(20);
    // The second job must not start (and must not abort the first) while
    // the first generation is in flight.
    expect(order).toEqual(["first-start"]);
    release_first();
    await expect(first).resolves.toBe("first-done");
    await expect(second).resolves.toBe("second-done");
    expect(order).toEqual(["first-start", "first-end", "second-run"]);
  });

  it("runs queued jobs in enqueue order", async () => {
    const order = [];
    await Promise.all(
      [1, 2, 3].map((n) =>
        enqueue_llm_job(async () => {
          order.push(n);
        }),
      ),
    );
    expect(order).toEqual([1, 2, 3]);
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
