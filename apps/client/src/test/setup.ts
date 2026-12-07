/**
 * Vitest Setup File
 *
 * This file runs before each test file and sets up the testing environment.
 */

import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vite-plus/test";

// Cleanup after each test
afterEach(() => {
  cleanup();
});

// The app's index.html sets the document language and title; axe checks both on the whole document.
document.documentElement.lang = "en";
document.title = "Mantine Builder";

// Mock window.matchMedia
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi
    .fn<(query: string) => Partial<MediaQueryList>>()
    .mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn<() => void>(),
      removeListener: vi.fn<() => void>(),
      addEventListener: vi.fn<() => void>(),
      removeEventListener: vi.fn<() => void>(),
      dispatchEvent: vi.fn<() => boolean>(),
    })),
});

// Mock ResizeObserver
class ResizeObserverMock {
  observe = vi.fn<() => void>();
  unobserve = vi.fn<() => void>();
  disconnect = vi.fn<() => void>();
}

window.ResizeObserver = ResizeObserverMock;

// Mock IntersectionObserver
class IntersectionObserverMock {
  root = null;
  rootMargin = "";
  thresholds = [];
  observe = vi.fn<() => void>();
  unobserve = vi.fn<() => void>();
  disconnect = vi.fn<() => void>();
  takeRecords = vi.fn<() => never[]>().mockReturnValue([]);
}

window.IntersectionObserver = IntersectionObserverMock as unknown as typeof IntersectionObserver;

// Mock crypto.randomUUID for node IDs. Keep the real Web Crypto for getRandomValues and subtle:
// the password KDF and the avatar code need them.
const realCrypto = globalThis.crypto;
Object.defineProperty(globalThis, "crypto", {
  value: {
    getRandomValues: realCrypto.getRandomValues.bind(realCrypto),
    subtle: realCrypto.subtle,
    randomUUID: () => Math.random().toString(36).substring(2, 15),
  },
});

// jsdom has no FontFaceSet. Mantine's autosize textarea subscribes to `document.fonts`, so a
// minimal stand-in keeps those components mountable.
if (!("fonts" in document)) {
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: {
      ready: Promise.resolve(),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    },
  });
}

// Mock scrollTo
Element.prototype.scrollTo = vi.fn<() => void>();
Element.prototype.scrollIntoView = vi.fn<() => void>();

// Suppress console.error for expected React errors in tests
const originalError = console.error;
console.error = (...args: unknown[]) => {
  // Ignore specific expected errors
  const message = args[0];
  if (
    typeof message === "string" &&
    (message.includes("Warning: ReactDOM.render") ||
      message.includes("Warning: An update to") ||
      message.includes("act(...)"))
  ) {
    return;
  }
  originalError.apply(console, args);
};
