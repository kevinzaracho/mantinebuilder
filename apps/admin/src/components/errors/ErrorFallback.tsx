import { useState } from "react";
import { reloadPage } from "@lib/navigation";
import { buildErrorReport } from "./error-report";
import { detectErrorScreenLanguage, ERROR_SCREEN_MESSAGES } from "./messages";

interface ErrorFallbackProps {
  error: Error;
  componentStack?: string | null;
  /** Where "Go to start" leads. A plain link, so it works even if the router is what broke. */
  homeHref?: string;
}

/**
 * Recovery screen shown by the app-level error boundary.
 *
 * It uses plain elements and its own stylesheet instead of Mantine: the providers sit below the
 * boundary, so a failure in them must still leave a usable screen.
 */
export function ErrorFallback({ error, componentStack, homeHref = "/" }: ErrorFallbackProps) {
  const messages = ERROR_SCREEN_MESSAGES[detectErrorScreenLanguage()];
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const report = buildErrorReport({ app: "admin", error, componentStack });

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  return (
    <main className="oc-error" role="alert" aria-labelledby="oc-error-title">
      <style>{STYLES}</style>

      <div className="oc-error__card">
        <h1 id="oc-error-title" className="oc-error__title">
          {messages.title}
        </h1>
        <p className="oc-error__text">{messages.description}</p>

        <div className="oc-error__actions">
          <button
            type="button"
            className="oc-error__button oc-error__button--primary"
            onClick={reloadPage}
          >
            {messages.reload}
          </button>
          <a className="oc-error__button" href={homeHref}>
            {messages.home}
          </a>
          <button type="button" className="oc-error__button" onClick={() => void copyReport()}>
            {messages.copyDetails}
          </button>
        </div>

        <output className="oc-error__hint">
          {copyState === "copied"
            ? messages.copied
            : copyState === "failed"
              ? messages.copyFailed
              : messages.reportHint}
        </output>

        <details className="oc-error__details">
          <summary>{messages.detailsTitle}</summary>
          <pre>{report}</pre>
        </details>
      </div>
    </main>
  );
}

const STYLES = `
.oc-error {
  --oc-bg: #f8f9fa; --oc-card: #ffffff; --oc-text: #212529; --oc-dim: #5c636a;
  --oc-border: #dee2e6; --oc-accent: #228be6; --oc-accent-text: #ffffff;
  min-height: 100dvh; display: grid; place-items: center; padding: 1rem;
  background: var(--oc-bg); color: var(--oc-text);
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
@media (prefers-color-scheme: dark) {
  .oc-error {
    --oc-bg: #1a1b1e; --oc-card: #25262b; --oc-text: #f1f3f5; --oc-dim: #adb5bd;
    --oc-border: #373a40; --oc-accent: #4dabf7; --oc-accent-text: #101113;
  }
}
.oc-error__card {
  width: 100%; max-width: 30rem; padding: 1.5rem; border-radius: 0.5rem;
  background: var(--oc-card); border: 1px solid var(--oc-border);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
.oc-error__title { margin: 0 0 0.5rem; font-size: 1.5rem; }
.oc-error__text { margin: 0 0 1.25rem; line-height: 1.5; color: var(--oc-dim); }
.oc-error__actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.oc-error__button {
  font: inherit; font-weight: 600; font-size: 0.875rem; cursor: pointer;
  padding: 0.5rem 0.875rem; border-radius: 0.25rem; text-decoration: none;
  color: var(--oc-text); background: transparent; border: 1px solid var(--oc-border);
}
.oc-error__button:hover { border-color: var(--oc-accent); }
.oc-error__button:focus-visible { outline: 2px solid var(--oc-accent); outline-offset: 2px; }
.oc-error__button--primary { background: var(--oc-accent); border-color: var(--oc-accent); color: var(--oc-accent-text); }
.oc-error__hint { margin: 1rem 0 0; font-size: 0.8125rem; color: var(--oc-dim); }
.oc-error__details { margin-top: 1rem; font-size: 0.8125rem; color: var(--oc-dim); }
.oc-error__details summary { cursor: pointer; }
.oc-error__details pre {
  margin: 0.5rem 0 0; padding: 0.75rem; max-height: 14rem; overflow: auto;
  white-space: pre-wrap; word-break: break-word; font-size: 0.75rem;
  background: var(--oc-bg); border: 1px solid var(--oc-border); border-radius: 0.25rem;
}
`;
