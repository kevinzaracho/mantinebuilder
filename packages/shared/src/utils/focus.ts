/**
 * Ref callback that focuses the element when it mounts.
 *
 * Use it as `ref={focusOnMount}` in place of the `autoFocus` prop. The function
 * identity is stable, so React calls it only on mount and unmount.
 */
export function focusOnMount(element: HTMLElement | null): void {
  element?.focus();
}
