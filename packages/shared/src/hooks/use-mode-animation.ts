import type { MantineColorScheme } from "@mantine/core";
import { useMantineColorScheme } from "@mantine/core";
import { useCallback, useRef } from "react";
import { flushSync } from "react-dom";

const isBrowser = typeof window !== "undefined";

const injectBaseStyles = () => {
  if (isBrowser) {
    const styleId = "theme-switch-base-style";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        ::view-transition-old(root),
        ::view-transition-new(root) {
          animation: none;
          mix-blend-mode: normal;
        }
      `;
      document.head.appendChild(style);
    }
  }
};

// Inject styles immediately
injectBaseStyles();

/**
 * Hook for animating color scheme transitions with a circular reveal effect.
 * Uses the View Transitions API for smooth theme switching animations.
 */
export const useModeAnimation = () => {
  const animatingRef = useRef(false);
  const mantineColorScheme = useMantineColorScheme();

  const ref = useRef<HTMLButtonElement | null>(null);

  const setColorScheme = useCallback(
    async (toScheme: MantineColorScheme) => {
      // Skip if already animating
      if (animatingRef.current) {
        return;
      }

      // If View Transitions API not supported, just change scheme
      if (!document.startViewTransition) {
        mantineColorScheme.setColorScheme(toScheme);
        return;
      }

      // Get position from ref if available and valid, otherwise use center of viewport
      let x: number;
      let y: number;
      let maxRadius: number;

      const rect = ref.current?.getBoundingClientRect();

      if (rect && rect.width > 0 && rect.height > 0) {
        // Use the ref element's center
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
        maxRadius = Math.hypot(
          Math.max(rect.left, window.innerWidth - rect.left),
          Math.max(rect.top, window.innerHeight - rect.top),
        );
      } else {
        // Fallback to viewport center
        x = window.innerWidth / 2;
        y = window.innerHeight / 2;
        maxRadius = Math.hypot(x, y);
      }

      animatingRef.current = true;

      try {
        const transition = document.startViewTransition(() => {
          flushSync(() => {
            mantineColorScheme.setColorScheme(toScheme);
          });
        });

        await transition.ready;

        document.documentElement.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxRadius}px at ${x}px ${y}px)`],
          },
          {
            duration: 500,
            easing: "cubic-bezier(0.32, 0, 0.67, 0)",
            pseudoElement: "::view-transition-new(root)",
          },
        );

        await transition.finished;
      } catch {
        // View transition was skipped or failed, that's ok
      } finally {
        animatingRef.current = false;
      }
    },
    [mantineColorScheme],
  );

  return {
    ref,
    setColorScheme,
  };
};
