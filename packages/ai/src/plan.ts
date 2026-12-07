import { z } from "zod";
import type { AgentLocale } from "./prompt";
import type { ToolDefinition } from "./tools/schemas";

/**
 * Planning the pages of a new project. One short run calls `plan_pages` once with the pages the
 * request implies: the home page first, then up to two more. It is the only step between the
 * theme run and the page runs, and it never touches the editor.
 */

export const MAX_PLANNED_PAGES = 3;

export interface PlannedPage {
  name: string;
  brief: string;
}

const PLAN_PAGES_NAME = "plan_pages";

const pageEntry = z.strictObject({
  name: z.string().trim().min(1).max(40),
  brief: z.string().trim().min(1).max(400),
});

const planPagesInput = z.strictObject({
  pages: z.array(pageEntry).min(1).max(MAX_PLANNED_PAGES),
});

/** The one tool of the planning run. It is not part of any editing mode. */
export const PLAN_PAGES_TOOL: ToolDefinition = {
  name: PLAN_PAGES_NAME,
  scope: "page",
  description:
    "Records the pages of the new project. Call it once. The first page is the home page; add up to two more only when the request clearly asks for them.",
  inputSchema: {
    type: "object",
    properties: {
      pages: {
        type: "array",
        minItems: 1,
        maxItems: MAX_PLANNED_PAGES,
        description: "The pages in order. The first one is the home page.",
        items: {
          type: "object",
          properties: {
            name: { type: "string", description: "Short page name, for example Pricing." },
            brief: {
              type: "string",
              description: "One sentence: what this page shows and says.",
            },
          },
          required: ["name", "brief"],
          additionalProperties: false,
        },
      },
    },
    required: ["pages"],
    additionalProperties: false,
  },
  eagerInputStreaming: false,
  input: planPagesInput,
};

const HOME_NAME: Record<AgentLocale, string> = { en: "Home", es: "Inicio" };

/** The system prompt of the planning run. Names and briefs follow the user's language. */
export function buildPlanPrompt(locale: AgentLocale): string {
  const language = locale === "es" ? "Spanish (rioplatense)" : "English";
  return [
    "You plan the pages of a new Mantine website or app from the user's request.",
    `Call ${PLAN_PAGES_NAME} exactly once. Do not write any other text.`,
    "Return one page, the home page, unless the request clearly asks for more pages of their own (for example pricing, about, contact, a menu). Never return more than three.",
    "Each brief is one sentence about what that page shows. Do not design it; the page is built later.",
    `Write the names and briefs in the language of the request. Use ${language} when the request does not show one. The interface language is only a default.`,
  ].join("\n");
}

export type PagePlanResult = { ok: true; pages: PlannedPage[] } | { ok: false; message: string };

/**
 * Validates the input of `plan_pages`. The first page is always the home page, so its name is set
 * to the localized "Home" whatever the model wrote.
 */
export function parsePagePlan(input: unknown, locale: AgentLocale): PagePlanResult {
  const parsed = planPagesInput.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? issue.path.join(".") : "input";
    return { ok: false, message: `Invalid plan at ${where}: ${issue?.message ?? "unknown"}.` };
  }
  const [home, ...rest] = parsed.data.pages;
  if (!home) return { ok: false, message: "The plan needs at least the home page." };
  return {
    ok: true,
    pages: [{ name: HOME_NAME[locale], brief: home.brief }, ...rest],
  };
}

/** The plan used when the model does not produce one: the home page alone, built from the request. */
export function fallbackPagePlan(request: string, locale: AgentLocale): PlannedPage[] {
  return [{ name: HOME_NAME[locale], brief: request.trim() || HOME_NAME[locale] }];
}
