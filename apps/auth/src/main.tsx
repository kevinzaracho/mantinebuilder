import { apiBaseUrl } from "@mantinebuilder/shared/utils";
import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { LazyApp } from "./app.lazy";
import { AppErrorBoundary } from "@components/errors/AppErrorBoundary";
import { SimpleFallback } from "@components/common/loader/SimpleFallback";
import { initLogger } from "@mantinebuilder/shared/utils";

// Initialize frontend logger
initLogger({
  source: "auth",
  apiUrl: apiBaseUrl(import.meta.env.VITE_API_URL),
  consoleOutput: import.meta.env.DEV,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      <Suspense fallback={<SimpleFallback />}>
        <LazyApp />
      </Suspense>
    </AppErrorBoundary>
  </StrictMode>,
);
