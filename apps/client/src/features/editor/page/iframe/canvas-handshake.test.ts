import { describe, it, expect, vi } from "vite-plus/test";
import {
  CANVAS_HANDSHAKE_ATTEMPTS,
  CANVAS_HANDSHAKE_TIMEOUT_MS,
  createHandshakeWatchdog,
} from "./canvas-handshake";

/** Manual timers: callbacks run only when the test advances time. */
function fakeTimers() {
  let now = 0;
  let nextId = 1;
  const pending = new Map<number, { at: number; callback: () => void }>();
  const schedule = (callback: () => void, ms: number): number => {
    const id = nextId++;
    pending.set(id, { at: now + ms, callback });
    return id;
  };
  const cancel = (handle: unknown): void => {
    pending.delete(handle as number);
  };
  const advance = (ms: number): void => {
    now += ms;
    for (const [id, timer] of pending) {
      if (timer.at <= now) {
        pending.delete(id);
        timer.callback();
      }
    }
  };
  return {
    schedule,
    cancel,
    advance,
    get size() {
      return pending.size;
    },
  };
}

describe("createHandshakeWatchdog", () => {
  it("reloads the iframe after each timeout and gives up after the last attempt", () => {
    const timers = fakeTimers();
    const onRetry = vi.fn<() => void>();
    const onGiveUp = vi.fn<() => void>();
    const watchdog = createHandshakeWatchdog({
      timeoutMs: CANVAS_HANDSHAKE_TIMEOUT_MS,
      maxAttempts: CANVAS_HANDSHAKE_ATTEMPTS,
      onRetry,
      onGiveUp,
      schedule: timers.schedule,
      cancel: timers.cancel,
    });

    watchdog.arm();
    timers.advance(CANVAS_HANDSHAKE_TIMEOUT_MS);
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Each reload is another attempt: the iframe loads, arms again, and times out.
    watchdog.arm();
    timers.advance(CANVAS_HANDSHAKE_TIMEOUT_MS);
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(onGiveUp).not.toHaveBeenCalled();

    watchdog.arm();
    timers.advance(CANVAS_HANDSHAKE_TIMEOUT_MS);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(watchdog.failedAttempts).toBe(CANVAS_HANDSHAKE_ATTEMPTS);
  });

  it("does nothing before the timeout", () => {
    const timers = fakeTimers();
    const onRetry = vi.fn<() => void>();
    const watchdog = createHandshakeWatchdog({
      timeoutMs: 1000,
      maxAttempts: 3,
      onRetry,
      onGiveUp: vi.fn<() => void>(),
      schedule: timers.schedule,
      cancel: timers.cancel,
    });
    watchdog.arm();
    timers.advance(999);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it("stops the timer and resets the failures on ready", () => {
    const timers = fakeTimers();
    const onRetry = vi.fn<() => void>();
    const onGiveUp = vi.fn<() => void>();
    const watchdog = createHandshakeWatchdog({
      timeoutMs: 1000,
      maxAttempts: 3,
      onRetry,
      onGiveUp,
      schedule: timers.schedule,
      cancel: timers.cancel,
    });

    watchdog.arm();
    timers.advance(1000);
    expect(watchdog.failedAttempts).toBe(1);

    watchdog.arm();
    watchdog.ready();
    expect(timers.size).toBe(0);
    expect(watchdog.failedAttempts).toBe(0);

    timers.advance(10_000);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onGiveUp).not.toHaveBeenCalled();
  });

  it("never arms again after dispose", () => {
    const timers = fakeTimers();
    const onRetry = vi.fn<() => void>();
    const watchdog = createHandshakeWatchdog({
      timeoutMs: 1000,
      maxAttempts: 3,
      onRetry,
      onGiveUp: vi.fn<() => void>(),
      schedule: timers.schedule,
      cancel: timers.cancel,
    });
    watchdog.arm();
    watchdog.dispose();
    expect(timers.size).toBe(0);
    watchdog.arm();
    timers.advance(10_000);
    expect(onRetry).not.toHaveBeenCalled();
  });
});

/**
 * The bug this handshake fixes. A bus delivers messages only to a listener that is registered at
 * delivery time, like the iframe window before CanvasRenderer's effect runs. The parent used to
 * send CANVAS_INIT on the iframe `load` event, which could be lost. With the handshake the iframe
 * announces itself after registering, and the parent answers with INIT.
 */
describe("canvas handshake sequence", () => {
  type Message = { type: string };

  /** Delivers only to the listener registered at delivery time. */
  function createBus() {
    let listener: ((message: Message) => void) | null = null;
    return {
      register(next: (message: Message) => void) {
        listener = next;
      },
      deliver(message: Message) {
        listener?.(message);
      },
    };
  }

  /**
   * One iframe load. The browser fires `load` before CanvasRenderer's effect has registered its
   * listener (the effect runs later). `protocol: "old"` sends INIT on load. `protocol: "new"`
   * sends nothing on load, and the iframe answers the parent's wait with CANVAS_HELLO once it
   * listens. The parent answers each HELLO with INIT.
   */
  function simulateLoad(protocol: "old" | "new"): boolean {
    const bus = createBus();
    let initialized = false;
    const iframeListener = (message: Message) => {
      if (message.type === "CANVAS_INIT") initialized = true;
    };

    if (protocol === "old") bus.deliver({ type: "CANVAS_INIT" }); // on load: lost
    bus.register(iframeListener); // CanvasRenderer effect runs here
    if (protocol === "new") bus.deliver({ type: "CANVAS_INIT" }); // parent answers the HELLO

    return initialized;
  }

  it("loses INIT sent on load when the listener registers later (old behaviour)", () => {
    expect(simulateLoad("old")).toBe(false);
  });

  it("initializes once the iframe announces itself after registering", () => {
    expect(simulateLoad("new")).toBe(true);
  });
});
