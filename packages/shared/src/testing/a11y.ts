/**
 * Accessibility checks for component tests. The rules are axe-core's WCAG 2.0/2.1/2.2 A and AA
 * rules, run against the whole document so portalled dialogs (Mantine modals) are included.
 *
 * `color-contrast` needs layout and computed pseudo-styles, which jsdom does not provide, so axe
 * cannot judge it here; the theme editor's contrast checks cover the palette itself.
 */

import axe, { type AxeResults, type Result } from "axe-core";

export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] as const;

/** Rules jsdom cannot evaluate; each one is covered by a real check elsewhere. */
const JSDOM_UNSUPPORTED_RULES = ["color-contrast", "color-contrast-enhanced"] as const;

export interface AxeCheckOptions {
  /** Extra rules to switch off for one screen, with the reason in the test that passes them. */
  disableRules?: readonly string[];
  /** Root to scan. Defaults to the whole document, so portalled dialogs are included. */
  context?: Element | Document;
}

export async function runAxe(options: AxeCheckOptions = {}): Promise<AxeResults> {
  const disabled = [...JSDOM_UNSUPPORTED_RULES, ...(options.disableRules ?? [])];
  return axe.run(options.context ?? document, {
    runOnly: { type: "tag", values: [...AXE_TAGS] },
    rules: Object.fromEntries(disabled.map((id) => [id, { enabled: false }])),
    resultTypes: ["violations"],
  });
}

function describeViolation(violation: Result): string {
  const targets = violation.nodes
    .slice(0, 3)
    .map((node) => node.target.join(" "))
    .join(", ");
  return `${violation.id} [${violation.impact ?? "n/a"}]: ${violation.help} (${targets})`;
}

/**
 * One readable line per violation, empty when the screen passes. Tests assert on it directly:
 * `expect(await axeViolationLines()).toEqual([])`, so a failure prints every violation.
 */
export async function axeViolationLines(options: AxeCheckOptions = {}): Promise<string[]> {
  const results = await runAxe(options);
  return results.violations.map(describeViolation);
}

/** The accessible name a button would announce, from its own text and labelling attributes. */
function buttonName(button: HTMLElement): string {
  const labelledBy = button.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ")
      .trim();
    if (text) return text;
  }
  const ariaLabel = button.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  const text = button.textContent?.trim();
  if (text) return text;
  const image = button.querySelector("img[alt]")?.getAttribute("alt")?.trim();
  if (image) return image;
  return button.getAttribute("title")?.trim() ?? "";
}

/**
 * Every button on screen (native buttons and role="button" elements) must have a name. Hidden
 * buttons (inside an aria-hidden or inert subtree, or display:none) are not announced, so they are
 * skipped.
 */
export function unnamedButtons(root: ParentNode = document.body): string[] {
  const candidates = Array.from(root.querySelectorAll<HTMLElement>("button, [role='button']"));
  return candidates
    .filter((button) => !button.closest("[aria-hidden='true'], [inert]"))
    .filter((button) => button.getAttribute("hidden") === null)
    .filter((button) => buttonName(button) === "")
    .map((button) => button.outerHTML.slice(0, 120));
}
