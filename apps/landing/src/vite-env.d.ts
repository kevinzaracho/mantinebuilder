/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the signed-in app, for the "Start free" and "Open the app" links. */
  readonly VITE_APP_URL?: string;
  /** Origin of the API Worker in production. Empty in development (same-origin /api proxy). */
  readonly VITE_API_URL?: string;
  /** Origin of the documentation site. */
  readonly VITE_DOCS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
