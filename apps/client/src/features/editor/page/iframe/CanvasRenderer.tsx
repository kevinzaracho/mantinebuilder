/**
 * Canvas Renderer
 *
 * Root component that runs inside the iframe canvas.
 * Receives page data from the parent editor via postMessage,
 * renders using the shared renderer, and sends interaction
 * events (clicks, hovers) back to the parent.
 *
 * This component owns its own MantineProvider, theme, and font loading.
 */

import { useEffect, useState, useCallback, useRef, useMemo, useLayoutEffect } from "react";
import {
  MantineProvider,
  createTheme,
  DEFAULT_THEME,
  mergeMantineTheme,
  Box,
  type MantineThemeOverride,
  type MantineColorScheme,
} from "@mantine/core";
import { renderPage } from "@renderer/page-renderer";
import { applyCanvasGhost, withoutGhost } from "@renderer/canvas-ghost";
import { useInjectCornerShape } from "@renderer/theme/use-inject-corner-shape";
import {
  sendToParent,
  onBridgeMessage,
  type CanvasGhost,
  type ParentToCanvasMessage,
} from "@renderer/canvas-bridge";
import type { PageNode } from "@mantinebuilder/shared/schemas";
import { serializeNode } from "../editing/clipboard";
import { findNode, isTextType } from "../editing/tree-nav";
import { readTextStyle } from "./canvas-dom";

/** Keys the canvas handles itself (scrolling) when the editor is not typing */
const KEYS_WITHOUT_SCROLL = new Set([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock"]);
/** Ctrl/Cmd keys the editor takes for itself (copy, cut and paste stay with the browser) */
const EDITOR_BROWSER_KEYS = new Set([
  "s",
  "d",
  "j",
  "k",
  "p",
  "g",
  "z",
  "y",
  "\\",
  "=",
  "+",
  "-",
  "0",
]);

/**
 * True while the user types into a field of the canvas (an input, or the text being edited):
 * keys then belong to that field, not to the editor's shortcuts.
 */
function isTypingTarget(): boolean {
  const active = document.activeElement as HTMLElement | null;
  if (!active) return false;
  const tag = active.tagName;
  return active.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/** Internal state for the canvas renderer */
interface CanvasState {
  nodesJson: PageNode[];
  themeJson: Record<string, unknown> | null;
  canvasBackground: string;
  colorScheme: MantineColorScheme;
  fontFamilyMap: Record<string, string>;
  selectedNodeId: string | null;
  outlinedNodeId: string | null;
  previewProps: Record<string, Record<string, unknown>> | null;
  /** The AI run's ghost preview, drawn over the page and never part of it */
  ghost: CanvasGhost | null;
  isReady: boolean;
}

const INITIAL_STATE: CanvasState = {
  nodesJson: [],
  themeJson: null,
  canvasBackground: "var(--mantine-color-body)",
  colorScheme: "auto",
  fontFamilyMap: {},
  selectedNodeId: null,
  outlinedNodeId: null,
  previewProps: null,
  ghost: null,
  isReady: false,
};

/**
 * Build a Mantine theme from themeJson, resolving font IDs.
 */
function buildMantineTheme(
  themeJson: Record<string, unknown> | null,
  fontFamilyMap: Record<string, string>,
): MantineThemeOverride {
  if (!themeJson || typeof themeJson !== "object") {
    return DEFAULT_THEME;
  }

  const resolveFontFamily = (fontId: unknown): string | undefined => {
    if (typeof fontId !== "string" || !fontId) return undefined;
    if (fontFamilyMap[fontId]) return fontFamilyMap[fontId];
    return fontId;
  };

  try {
    const fontFamily = resolveFontFamily(themeJson.fontFamily);
    const headingsFontFamily = resolveFontFamily(
      (themeJson.headings as { fontFamily?: string } | undefined)?.fontFamily,
    );
    const fontFamilyMonospace = resolveFontFamily(themeJson.fontFamilyMonospace);

    const fontOverrides: Record<string, unknown> = {};
    if (fontFamily) fontOverrides.fontFamily = fontFamily;
    if (fontFamilyMonospace) fontOverrides.fontFamilyMonospace = fontFamilyMonospace;
    if (headingsFontFamily && themeJson.headings) {
      fontOverrides.headings = {
        ...(themeJson.headings as object),
        fontFamily: headingsFontFamily,
      };
    }

    const baseTheme = createTheme({
      ...(themeJson as Parameters<typeof createTheme>[0]),
      ...fontOverrides,
    });

    return mergeMantineTheme(DEFAULT_THEME, baseTheme);
  } catch {
    return DEFAULT_THEME;
  }
}

export function CanvasRenderer() {
  const [state, setState] = useState<CanvasState>(INITIAL_STATE);
  const rootRef = useRef<HTMLDivElement>(null);
  /** Node ids the parent asked rects for (other people's selections) */
  const reportedIdsRef = useRef<string[]>([]);
  /** The latest page and selection, for the clipboard handlers (they run outside React) */
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  // ─── Node rects for the parent's overlays ─────────────────────────
  // Sent on request, on scroll and resize, and after the nodes change. Viewport coordinates of
  // the iframe, so the parent can place outlines over the same frame.
  const reportRects = useCallback(() => {
    if (reportedIdsRef.current.length === 0) return;
    const rects: Record<string, { top: number; left: number; width: number; height: number }> = {};
    for (const nodeId of reportedIdsRef.current) {
      const element = document.querySelector(`[data-node-id="${CSS.escape(nodeId)}"]`);
      if (!element) continue;
      const box = element.getBoundingClientRect();
      rects[nodeId] = { top: box.top, left: box.left, width: box.width, height: box.height };
    }
    sendToParent({ type: "CANVAS_NODE_RECTS", rects });
  }, []);

  // ─── Listen for parent messages ─────────────────────────────────
  useEffect(() => {
    const unsubscribe = onBridgeMessage<ParentToCanvasMessage>((msg) => {
      switch (msg.type) {
        case "CANVAS_INIT":
          setState((prev) => ({
            ...prev,
            nodesJson: msg.nodesJson,
            themeJson: msg.themeJson,
            canvasBackground: msg.canvasBackground,
            colorScheme: msg.colorScheme,
            fontFamilyMap: msg.fontFamilyMap,
            isReady: true,
          }));
          // Tell parent we're ready
          sendToParent({ type: "CANVAS_READY" });
          break;

        case "CANVAS_UPDATE_NODES":
          setState((prev) => ({ ...prev, nodesJson: msg.nodesJson }));
          break;

        case "CANVAS_SET_GHOST":
          setState((prev) => ({ ...prev, ghost: msg.ghost }));
          break;

        case "CANVAS_SET_OUTLINED":
          setState((prev) => ({ ...prev, outlinedNodeId: msg.nodeId }));
          break;

        case "CANVAS_SET_SELECTED":
          setState((prev) => ({ ...prev, selectedNodeId: msg.nodeId }));
          break;

        case "CANVAS_SET_PREVIEW_PROPS":
          setState((prev) => ({ ...prev, previewProps: msg.previewProps }));
          break;

        case "CANVAS_UPDATE_THEME":
          setState((prev) => ({ ...prev, themeJson: msg.themeJson }));
          break;

        case "CANVAS_UPDATE_BACKGROUND":
          setState((prev) => ({ ...prev, canvasBackground: msg.canvasBackground }));
          break;

        case "CANVAS_UPDATE_COLOR_SCHEME":
          setState((prev) => ({ ...prev, colorScheme: msg.colorScheme }));
          break;

        case "CANVAS_UPDATE_FONT_MAP":
          setState((prev) => ({ ...prev, fontFamilyMap: msg.fontFamilyMap }));
          break;

        case "CANVAS_INJECT_FONT_CSS":
          // Inject @font-face CSS from parent into iframe document
          for (const { fontId, css } of msg.fonts) {
            if (!css || document.querySelector(`style[data-fontsource="${fontId}"]`)) continue;
            const style = document.createElement("style");
            style.setAttribute("data-fontsource", fontId);
            style.textContent = css;
            document.head.appendChild(style);
          }
          break;

        case "CANVAS_SCROLL_TO":
          // Follow mode: bring the followed person's pointer into the upper third of the view
          window.scrollTo({ top: Math.max(0, msg.y - window.innerHeight / 3), behavior: "auto" });
          break;

        case "CANVAS_REPORT_RECTS":
          reportedIdsRef.current = msg.nodeIds;
          reportRects();
          break;
      }
    });

    // The listener is registered now: ask the parent for the init data. The parent answers every
    // HELLO, so a HELLO that arrives before the listener existed cannot be lost.
    sendToParent({ type: "CANVAS_HELLO" });

    return unsubscribe;
  }, [reportRects]);

  // ─── Build theme ─────────────────────────────────────────────────
  const theme = useMemo(
    () => buildMantineTheme(state.themeJson, state.fontFamilyMap),
    [state.themeJson, state.fontFamilyMap],
  );

  // Inject corner-shape CSS
  const cornerShape = state.themeJson?.cornerShape as string | undefined;
  useInjectCornerShape(cornerShape);

  // ─── Click handling (NCA algorithm) ──────────────────────────────
  // We send the raw click info to the parent, which handles the NCA
  // selection logic (since it owns the store and knows selectedNodeId)
  const handleClickCapture = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const closestNode = target.closest("[data-node-id]");

    // A clicked button would keep the keyboard; the editor's shortcuts need the canvas to hold it
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && !isTypingTarget()) {
      active.blur();
    }

    if (closestNode) {
      const nodeId = closestNode.getAttribute("data-node-id");
      if (!nodeId) return;

      e.stopPropagation();
      e.preventDefault();

      sendToParent({
        type: "CANVAS_NODE_CLICKED",
        nodeId,
        ctrlKey: e.ctrlKey || e.metaKey,
      });
    } else {
      sendToParent({ type: "CANVAS_CLICKED_EMPTY" });
    }
  }, []);

  // ─── Hover handling ──────────────────────────────────────────────
  const lastHoveredRef = useRef<string | null>(null);

  // Pointer position for the other editors' cursors, throttled
  const lastPointerAtRef = useRef(0);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const closestNode = target.closest("[data-node-id]");
    const nodeId = closestNode?.getAttribute("data-node-id") ?? null;

    if (nodeId !== lastHoveredRef.current) {
      lastHoveredRef.current = nodeId;
      sendToParent({ type: "CANVAS_NODE_HOVERED", nodeId });
    }

    const now = Date.now();
    const box = rootRef.current?.getBoundingClientRect();
    if (now - lastPointerAtRef.current >= 50 && box && box.width > 0) {
      lastPointerAtRef.current = now;
      sendToParent({
        type: "CANVAS_POINTER",
        x: (e.clientX - box.left) / box.width,
        // Page coordinates (px from the top of the document), so every editor maps them alike
        y: e.clientY + window.scrollY,
      });
    }
  }, []);

  const handlePointerLeave = useCallback(() => {
    if (lastHoveredRef.current !== null) {
      lastHoveredRef.current = null;
      sendToParent({ type: "CANVAS_NODE_HOVERED", nodeId: null });
    }
    sendToParent({ type: "CANVAS_POINTER_LEAVE" });
  }, []);

  // ─── Double click: inline text editing happens in the editor, over the canvas ──
  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    const element = (e.target as HTMLElement).closest<HTMLElement>("[data-node-id]");
    const nodeId = element?.getAttribute("data-node-id");
    const type = element?.getAttribute("data-node-type");
    if (!element || !nodeId || !type || !isTextType(type)) return;

    e.preventDefault();
    const box = element.getBoundingClientRect();
    sendToParent({
      type: "CANVAS_NODE_DOUBLE_CLICKED",
      nodeId,
      rect: { top: box.top, left: box.left, width: box.width, height: box.height },
      style: readTextStyle(element, window),
    });
  }, []);

  // ─── Keys, clipboard and zoom wheel: forwarded so the editor's shortcuts work here too ──
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTypingTarget()) return;
      if (MODIFIER_KEYS.has(event.key)) return;
      // The editor answers these: the browser must not also save, search or zoom the page
      if ((event.ctrlKey || event.metaKey) && EDITOR_BROWSER_KEYS.has(event.key.toLowerCase())) {
        event.preventDefault();
      }
      if (KEYS_WITHOUT_SCROLL.has(event.key)) event.preventDefault();
      sendToParent({
        type: "CANVAS_KEYDOWN",
        key: event.key,
        code: event.code,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
      });
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== " " || isTypingTarget()) return;
      sendToParent({ type: "CANVAS_KEYUP", key: event.key, code: event.code });
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      sendToParent({ type: "CANVAS_WHEEL_ZOOM", deltaY: event.deltaY, clientX: event.clientX });
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);

  useEffect(() => {
    // A selection of text is the user's to copy: only a plain selection of nodes is ours
    const selectedText = () => {
      const selection = window.getSelection();
      return selection !== null && !selection.isCollapsed && selection.toString() !== "";
    };
    const writeSelectedNode = (event: ClipboardEvent): boolean => {
      const { nodesJson, selectedNodeId } = stateRef.current;
      const node = selectedNodeId ? findNode(nodesJson, selectedNodeId) : null;
      if (!node || !event.clipboardData) return false;
      event.clipboardData.setData("text/plain", serializeNode(node));
      event.preventDefault();
      return true;
    };
    const onCopy = (event: ClipboardEvent) => {
      if (isTypingTarget() || selectedText()) return;
      writeSelectedNode(event);
    };
    const onCut = (event: ClipboardEvent) => {
      if (isTypingTarget() || selectedText()) return;
      if (writeSelectedNode(event)) sendToParent({ type: "CANVAS_CLIPBOARD", action: "cut" });
    };
    const onPaste = (event: ClipboardEvent) => {
      if (isTypingTarget()) return;
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (text === "") return;
      event.preventDefault();
      sendToParent({ type: "CANVAS_CLIPBOARD", action: "paste", text });
    };

    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCut);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("paste", onPaste);
    };
  }, []);

  // Scroll and resize: the parent maps remote pointers and rects with them
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      sendToParent({ type: "CANVAS_SCROLL", y: window.scrollY });
      reportRects();
    };
    const onResize = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        reportRects();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [reportRects]);

  // ─── Context menu handling ───────────────────────────────────────
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const closestNode = target.closest("[data-node-id]");
    const nodeId = closestNode?.getAttribute("data-node-id");
    e.preventDefault();
    if (nodeId) {
      sendToParent({
        type: "CANVAS_NODE_CONTEXT_MENU",
        nodeId,
        x: e.clientX,
        y: e.clientY,
      });
    } else {
      sendToParent({ type: "CANVAS_EMPTY_CONTEXT_MENU", x: e.clientX, y: e.clientY });
    }
  }, []);

  // Nodes moved or changed: the outlines of remote selections move with them
  useEffect(() => {
    reportRects();
  }, [state.nodesJson, reportRects]);

  // ─── Report canvas size changes ──────────────────────────────────
  useEffect(() => {
    if (!rootRef.current) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        sendToParent({
          type: "CANVAS_RESIZE",
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });

    observer.observe(rootRef.current);
    return () => observer.disconnect();
  }, []);

  // The page with the AI ghost preview merged in (the ghost is never in the page document)
  const view = useMemo(
    () =>
      state.ghost ? applyCanvasGhost(state.nodesJson, state.ghost) : withoutGhost(state.nodesJson),
    [state.nodesJson, state.ghost],
  );

  // Don't render until we get the INIT message
  if (!state.isReady) {
    return null;
  }

  return (
    <MantineProvider
      theme={theme}
      defaultColorScheme={state.colorScheme}
      forceColorScheme={state.colorScheme === "auto" ? undefined : state.colorScheme}
    >
      <Box
        ref={rootRef}
        onClickCapture={handleClickCapture}
        onDoubleClick={handleDoubleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handlePointerLeave}
        onContextMenu={handleContextMenu}
        style={{
          minHeight: "100vh",
          backgroundColor: state.canvasBackground,
        }}
      >
        {renderPage(view.nodes, {
          editorMode: true,
          selectedNodeId: state.selectedNodeId,
          outlinedNodeId: state.outlinedNodeId,
          fontFamilyMap: state.fontFamilyMap,
          previewProps: state.previewProps,
          ghost: view.ids.size > 0 ? { ids: view.ids, rootIds: view.rootIds } : undefined,
        })}
      </Box>
    </MantineProvider>
  );
}
