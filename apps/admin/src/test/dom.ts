/**
 * Small DOM helpers for component tests: React's own `act` plus the few queries and events the
 * forms need. (@testing-library is not a dependency of this app.)
 */

import { act } from "react";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Lets pending promises and React updates settle. */
export async function flush(ms = 0): Promise<void> {
  await act(async () => {
    await sleep(ms);
  });
}

/** Re-runs `assertion` until it stops throwing, letting React update in between. */
export async function waitFor(assertion: () => void, timeout = 8000): Promise<void> {
  const deadline = Date.now() + timeout;
  for (;;) {
    try {
      assertion();
      return;
    } catch (error) {
      if (Date.now() > deadline) {
        throw error;
      }
      await flush(20);
    }
  }
}

/** Types into a controlled React input: sets the value natively, then fires `input`. */
export async function typeInto(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    // React tracks the value property it installed; the prototype setter bypasses that tracker.
    const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    descriptor?.set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

export async function click(element: Element): Promise<void> {
  await act(async () => {
    (element as HTMLElement).click();
  });
}

/** Submits the form as its submit button would, so React's onSubmit runs as in a browser. */
export async function submit(form: HTMLFormElement): Promise<void> {
  await act(async () => {
    form.requestSubmit();
  });
}

export function queryByText<T extends HTMLElement = HTMLElement>(
  root: ParentNode,
  text: string,
  selector = "*",
): T | null {
  const matches = [...root.querySelectorAll<T>(selector)].filter(
    (element) => element.textContent?.trim() === text,
  );
  // The innermost element whose text is exactly `text`.
  return (
    matches.find(
      (element) => !matches.some((other) => other !== element && element.contains(other)),
    ) ?? null
  );
}
