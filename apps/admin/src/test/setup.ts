/**
 * Vitest setup for the admin app (jsdom). Provides the browser APIs Mantine reads at mount time
 * and tells React that `act` is in use.
 */

import { vi } from "vite-plus/test";

// React 19 warns when state updates happen outside act() unless this flag is set.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The app's index.html sets the document language and title; axe checks both on the whole document.
document.documentElement.lang = "en";
document.title = "Mantine Builder";

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn<(query: string) => Partial<MediaQueryList>>().mockImplementation((query) => ({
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

class ResizeObserverMock {
  observe = vi.fn<() => void>();
  unobserve = vi.fn<() => void>();
  disconnect = vi.fn<() => void>();
}
window.ResizeObserver = ResizeObserverMock;

Element.prototype.scrollIntoView = vi.fn<() => void>();
