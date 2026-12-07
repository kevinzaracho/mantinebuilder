/**
 * Canvas handshake
 *
 * The iframe announces CANVAS_HELLO once its message listener is registered. The parent answers
 * every HELLO with CANVAS_INIT, so the init data can never be lost to the race between the iframe
 * `load` event and the listener effect. A watchdog on the parent reloads the iframe when no
 * CANVAS_READY arrives in time, and gives up after a few attempts (the editor then shows an error).
 */

/** How long one attempt may take before the iframe is reloaded. */
export const CANVAS_HANDSHAKE_TIMEOUT_MS = 4_000;

/** Attempts before the canvas is reported as failed. */
export const CANVAS_HANDSHAKE_ATTEMPTS = 3;

export interface HandshakeWatchdogOptions {
  timeoutMs: number;
  maxAttempts: number;
  /** Reloads the iframe. The new load sends CANVAS_HELLO again. */
  onRetry: () => void;
  /** Every attempt timed out. */
  onGiveUp: () => void;
  /** Injected for tests. Defaults to the global timers. */
  schedule?: (callback: () => void, ms: number) => unknown;
  cancel?: (handle: unknown) => void;
}

export interface HandshakeWatchdog {
  /** Call on every iframe load. Re-arms the timer for the new attempt. */
  arm(): void;
  /** Call when CANVAS_READY arrives. Stops the timer and resets the attempts. */
  ready(): void;
  /** Stops the timer for good (unmount). */
  dispose(): void;
  /** Timed-out attempts since the last ready. */
  readonly failedAttempts: number;
}

export function createHandshakeWatchdog(options: HandshakeWatchdogOptions): HandshakeWatchdog {
  const schedule =
    options.schedule ??
    ((callback: () => void, ms: number) => globalThis.setTimeout(callback, ms) as unknown);
  const cancel =
    options.cancel ??
    ((handle: unknown) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>));

  let handle: unknown = null;
  let failed = 0;
  let disposed = false;

  const clear = (): void => {
    if (handle !== null) {
      cancel(handle);
      handle = null;
    }
  };

  return {
    arm() {
      if (disposed) return;
      clear();
      handle = schedule(() => {
        handle = null;
        failed += 1;
        if (failed < options.maxAttempts) {
          options.onRetry();
        } else {
          options.onGiveUp();
        }
      }, options.timeoutMs);
    },
    ready() {
      clear();
      failed = 0;
    },
    dispose() {
      disposed = true;
      clear();
    },
    get failedAttempts() {
      return failed;
    },
  };
}
