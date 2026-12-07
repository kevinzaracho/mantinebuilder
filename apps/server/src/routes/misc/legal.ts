import type { Hono } from "hono";
import type { AppEnv } from "../../env";
import { privacyMarkdown } from "./legal-privacy";
import { termsMarkdown } from "./legal-terms";

/** GET /api/legal/terms and /api/legal/privacy: markdown documents. */
export function registerLegalRoutes(app: Hono<AppEnv>): void {
  app.get("/api/legal/terms", () => markdown(termsMarkdown));
  app.get("/api/legal/privacy", () => markdown(privacyMarkdown));
}

function markdown(body: string): Response {
  return new Response(body, { headers: { "Content-Type": "text/markdown" } });
}
