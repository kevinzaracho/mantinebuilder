/**
 * Full-page navigation. Kept in its own module so tests can replace it: jsdom cannot reload the
 * test page.
 */

export function reloadPage(): void {
  window.location.reload();
}
