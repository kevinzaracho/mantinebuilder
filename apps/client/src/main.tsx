import { apiBaseUrl } from "@mantinebuilder/shared/utils";
import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { LazyApp } from "./app.lazy";
import { Fallback } from "@components/common/loader/Fallback";
import { initLogger } from "@mantinebuilder/shared/utils";
import { AppErrorBoundary } from "@components/errors/AppErrorBoundary";

// Initialize frontend logger
initLogger({
  source: "client",
  apiUrl: apiBaseUrl(import.meta.env.VITE_API_URL),
  consoleOutput: import.meta.env.DEV,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      <Suspense fallback={<Fallback />}>
        <LazyApp />
      </Suspense>
    </AppErrorBoundary>
  </StrictMode>,
);
