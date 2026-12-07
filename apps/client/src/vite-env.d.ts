/// <reference types="vite/client" />

// Build-time constants injected by Vite
declare const __APP_VERSION__: string;
declare const __BUILD_TIME__: string;

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_AUTH_URL?: string;
  readonly VITE_LANDING_URL?: string;
  readonly VITE_PREVIEW_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
