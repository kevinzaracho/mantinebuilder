/**
 * Simple Fallback
 *
 * A minimal loading fallback that does NOT depend on Mantine.
 * Used for initial app loading before Mantine is loaded.
 * This ensures Mantine can be properly lazy loaded.
 */

import type { CSSProperties } from "react";

const containerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  height: "100dvh",
  width: "100dvw",
  backgroundColor: "var(--simple-fallback-bg, #f8f9fa)",
};

const spinnerStyle: CSSProperties = {
  width: "40px",
  height: "40px",
  border: "3px solid var(--simple-fallback-border, #e9ecef)",
  borderTopColor: "var(--simple-fallback-accent, #228be6)",
  borderRadius: "50%",
  animation: "simple-fallback-spin 0.8s linear infinite",
};

// Inject keyframes once
const styleId = "simple-fallback-styles";
if (typeof document !== "undefined" && !document.getElementById(styleId)) {
  const style = document.createElement("style");
  style.id = styleId;
  style.textContent = `
    @keyframes simple-fallback-spin {
      to { transform: rotate(360deg); }
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --simple-fallback-bg: #1a1b1e;
        --simple-fallback-border: #373a40;
        --simple-fallback-accent: #339af0;
      }
    }
  `;
  document.head.appendChild(style);
}

export function SimpleFallback() {
  return (
    <div style={containerStyle}>
      <div style={spinnerStyle} />
    </div>
  );
}
