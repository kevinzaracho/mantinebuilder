/**
 * Full-page navigation. Kept in its own module so tests can replace it: jsdom cannot navigate
 * away from, or reload, the test page.
 */

/** Leaves this app for another one (the editor). */
export function redirectTo(url: string): void {
  window.location.href = url;
}

export function reloadPage(): void {
  window.location.reload();
}
