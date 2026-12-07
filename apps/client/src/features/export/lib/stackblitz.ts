/**
 * StackBlitz SDK, loaded on demand: it is only needed when someone opens a project in StackBlitz,
 * so it stays out of the main chunk.
 */

export type StackblitzSdk = typeof import("@stackblitz/sdk").default;

let pending: Promise<StackblitzSdk> | undefined;

export function loadStackblitz(): Promise<StackblitzSdk> {
  pending ??= import("@stackblitz/sdk").then((module) => module.default);
  // A failed load (offline) must not stick: the next click tries again.
  pending.catch(() => {
    pending = undefined;
  });
  return pending;
}
