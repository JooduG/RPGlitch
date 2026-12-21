import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExecutionStore, execution } from "./execution.svelte.js";

describe("ExecutionStore (execution)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execution.complete();
    execution.intent_active = false;
    execution.loading = false;
    execution.end_stream();
    execution.stream.abort_controller = null;
  });

  it("exports a singleton execution instance", () => {
    expect(execution).toBeInstanceOf(ExecutionStore);
    expect(execution.phase).toBe("idle");
    expect(execution.busy).toBe(false);
  });

  it("unifies phase, intent_active, and loading under busy", () => {
    execution.loading = true;
    expect(execution.busy).toBe(true);
    execution.loading = false;
    expect(execution.busy).toBe(false);

    execution.intent_active = true;
    expect(execution.busy).toBe(true);
    execution.intent_active = false;
    expect(execution.busy).toBe(false);

    execution.start_generation("ai");
    expect(execution.phase).toBe("generating");
    expect(execution.busy).toBe(true);
    execution.complete();
    expect(execution.phase).toBe("idle");
    expect(execution.busy).toBe(false);
  });

  it("manages stream lifecycle without voice side effects", () => {
    execution.start_stream("msg-1", "ai");
    expect(execution.stream.active).toBe(true);
    expect(execution.stream.node_id).toBe("msg-1");
    expect(execution.stream.role).toBe("ai");

    execution.update_stream("Hello world. ");
    expect(execution.stream.content).toBe("Hello world. ");

    execution.end_stream();
    expect(execution.stream.active).toBe(false);
    expect(execution.stream.content).toBe("");
    expect(execution.stream.node_id).toBeNull();
  });

  it("interrupts active AbortController", () => {
    const mock_abort = vi.fn();
    // @ts-ignore
    execution.stream.abort_controller = { abort: mock_abort };
    execution.interrupt();
    expect(mock_abort).toHaveBeenCalledTimes(1);
  });

  it("notifies interrupt listeners and stops notifying after removal", () => {
    const listener = vi.fn();
    execution.add_interrupt_listener(listener);
    execution.interrupt();
    expect(listener).toHaveBeenCalledTimes(1);
    execution.remove_interrupt_listener(listener);
    execution.interrupt();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("recover() resets locks, aborts stream, and clears loading", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    execution.lock();
    execution.intent_active = true;
    execution.loading = true;
    execution.start_stream("node-1", "ai");
    execution.update_stream("partial");
    const mock_abort = vi.fn();
    // @ts-ignore
    execution.stream.abort_controller = { abort: mock_abort };

    execution.recover("Unit test forced unstick");

    expect(execution.phase).toBe("idle");
    expect(execution.intent_active).toBe(false);
    expect(execution.loading).toBe(false);
    expect(execution.stream.active).toBe(false);
    expect(execution.stream.content).toBe("");
    expect(mock_abort).toHaveBeenCalled();
    expect(execution.stream.abort_controller).toBeNull();
  });
});
