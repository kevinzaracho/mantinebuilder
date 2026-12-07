import { useState } from "react";

/**
 * Full-page recovery screen. It is plain HTML with inline styles because it renders above the
 * Mantine and i18n providers, which may be the thing that broke. Copy is in code (en and es).
 */

type Copy = {
  title: string;
  body: string;
  reload: string;
  home: string;
  copy: string;
  copied: string;
};

const COPY: Record<"en" | "es", Copy> = {
  en: {
    title: "Something went wrong",
    body: "The editor hit an unexpected error. Your last saved changes are safe. Reload to continue.",
    reload: "Reload",
    home: "Go to start",
    copy: "Copy error details",
    copied: "Copied",
  },
  es: {
    title: "Algo salió mal",
    body: "El editor tuvo un error inesperado. Tus últimos cambios guardados están a salvo. Recargá para seguir.",
    reload: "Recargar",
    home: "Ir al inicio",
    copy: "Copiar detalles del error",
    copied: "Copiado",
  },
};

function currentCopy(): Copy {
  return navigator.language.toLowerCase().startsWith("es") ? COPY.es : COPY.en;
}

interface AppErrorFallbackProps {
  error: Error;
  /** Hide "Go to start" where it makes no sense (the canvas iframe). */
  showHome?: boolean;
}

/** Error details without the query string or any personal data. */
export function errorReport(error: Error): string {
  return [
    `Mantine Builder error: ${error.name}: ${error.message}`,
    `Page: ${window.location.origin}${window.location.pathname}`,
    `Time: ${new Date().toISOString()}`,
    error.stack ? error.stack.split("\n").slice(0, 8).join("\n") : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function AppErrorFallback({ error, showHome = true }: AppErrorFallbackProps) {
  const copy = currentCopy();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(errorReport(error)).then(() => setCopied(true));
  };

  return (
    <main
      role="alert"
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: 16,
        fontFamily: "system-ui, sans-serif",
        background: "#f8f9fa",
        color: "#212529",
      }}
    >
      <div style={{ maxWidth: 420, textAlign: "center" }}>
        <h1 style={{ fontSize: 24, margin: "0 0 12px" }}>{copy.title}</h1>
        <p style={{ margin: "0 0 20px", lineHeight: 1.5 }}>{copy.body}</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
          <button type="button" onClick={() => window.location.reload()} style={buttonStyle}>
            {copy.reload}
          </button>
          {showHome && (
            <button
              type="button"
              onClick={() => {
                window.location.assign("/");
              }}
              style={buttonStyle}
            >
              {copy.home}
            </button>
          )}
          <button type="button" onClick={handleCopy} style={buttonStyle}>
            {copied ? copy.copied : copy.copy}
          </button>
        </div>
      </div>
    </main>
  );
}

const buttonStyle = {
  padding: "8px 14px",
  borderRadius: 6,
  border: "1px solid #adb5bd",
  background: "#fff",
  color: "#212529",
  cursor: "pointer",
  font: "inherit",
} as const;
