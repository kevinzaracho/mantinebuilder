/**
 * Iframe Canvas
 *
 * Host component in the parent editor that manages the iframe.
 * It creates the iframe element, sends data updates via postMessage,
 * and receives interaction events back from the canvas.
 *
 * This replaces the inline rendering in PageEditorCanvas — instead of
 * calling renderPage() directly, it delegates to the isolated iframe.
 *
 * Handshake: the canvas sends CANVAS_HELLO once it listens, and every HELLO gets a CANVAS_INIT
 * with the current state. A watchdog reloads the iframe when no CANVAS_READY arrives in time.
 *
 * The editor mounts it inside a zoomable stage (see PageEditorCanvas), so `fill` makes the canvas
 * take the size of its parent instead of the viewport, and `frameWidth` sets the device width.
 */

import { useEffect, useRef, useCallback, useState, useMemo, useLayoutEffect } from "react";
import { Box, Button, Center, Group, Loader, Text, useComputedColorScheme } from "@mantine/core";
import { useTranslation } from "react-i18next";
import {
  sendToCanvas,
  onBridgeMessage,
  type CanvasGhost,
  type CanvasTextStyle,
  type CanvasToParentMessage,
  type ParentToCanvasMessage,
} from "@renderer/canvas-bridge";
import type { PageNode } from "@mantinebuilder/shared/schemas";
import type { CanvasSettings } from "@features/pages/store/pageEditorStore";
import { useCurrentThemeData, useThemeFontMap } from "@providers/mantine/theme-context";
import { useThemeEditorStore } from "@features/editor/theme/store/themeEditorStore";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { deepMerge } from "@lib/utils/deep-merge";
import { VIEWPORT_PRESETS } from "./viewport-presets";
import { useCollabStore } from "@features/collab/collab-store";
import { CanvasPresence, type NodeRect } from "@features/collab/components/CanvasPresence";
import { peersAt } from "@features/collab/presence-view";
import {
  CANVAS_HANDSHAKE_ATTEMPTS,
  CANVAS_HANDSHAKE_TIMEOUT_MS,
  createHandshakeWatchdog,
  type HandshakeWatchdog,
} from "./canvas-handshake";

// ─── Props ─────────────────────────────────────────────────────────────

/** A key the canvas forwards, as the editor's keymap reads it */
export interface ForwardedKey {
  key: string;
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

interface IframeCanvasProps {
  nodesJson: PageNode[];
  selectedNodeId: string | null;
  outlinedNodeId: string | null;
  canvasSettings: CanvasSettings;
  fontFamilyMap: Record<string, string>;
  previewProps: Record<string, Record<string, unknown>> | null;
  /** Preset index for the device width when `frameWidth` is not given (0=Desktop, 1=Tablet, 2=Mobile) */
  viewportIndex?: number;
  /** Device width in CSS px. null fills the parent's width. Overrides `viewportIndex`. */
  frameWidth?: number | null;
  /** Fill the parent's height instead of the viewport's (the editor's stage has its own size) */
  fill?: boolean;
  /** Nodes whose rects the parent draws overlays for (hover, selection, editing) */
  highlightedNodeIds?: readonly string[];
  /** The AI run's ghost preview (see features/ai ghost store). Drawn on the canvas only. */
  ghost?: CanvasGhost | null;
  /** Callback when a node is clicked in the canvas */
  onNodeClicked: (nodeId: string, ctrlKey: boolean) => void;
  /** Callback when empty canvas area is clicked */
  onEmptyClick: () => void;
  /** Callback when the pointer enters or leaves a node (null when it is on no node) */
  onNodeHovered?: (nodeId: string | null) => void;
  /** Callback when a node context menu is requested (iframe viewport coordinates) */
  onNodeContextMenu?: (nodeId: string, x: number, y: number) => void;
  /** Callback when the empty canvas is right-clicked (iframe viewport coordinates) */
  onEmptyContextMenu?: (x: number, y: number) => void;
  /** Callback when a text node is double clicked; the rect and style are in the canvas */
  onNodeDoubleClicked?: (nodeId: string, rect: NodeRect, style: CanvasTextStyle) => void;
  /** Keys pressed while the canvas has focus */
  onKeyDown?: (key: ForwardedKey) => void;
  /** Keys released while the canvas has focus (only the space bar is forwarded) */
  onKeyUp?: (key: Pick<ForwardedKey, "key" | "code">) => void;
  /** Ctrl/Cmd + wheel (or pinch) over the canvas */
  onWheelZoom?: (deltaY: number, clientX: number) => void;
  /** Cut or paste inside the canvas */
  onClipboard?: (action: "cut" | "paste", text?: string) => void;
  /** Rects of the highlighted nodes, in the canvas viewport, as they last were */
  onRectsChange?: (rects: Record<string, NodeRect>) => void;
}

type CanvasInitMessage = Extract<ParentToCanvasMessage, { type: "CANVAS_INIT" }>;

export function IframeCanvas({
  nodesJson,
  selectedNodeId,
  outlinedNodeId,
  canvasSettings,
  fontFamilyMap,
  previewProps,
  viewportIndex = 0,
  frameWidth,
  fill = false,
  highlightedNodeIds,
  ghost = null,
  onNodeClicked,
  onEmptyClick,
  onNodeHovered,
  onNodeContextMenu,
  onEmptyContextMenu,
  onNodeDoubleClicked,
  onKeyDown,
  onKeyUp,
  onWheelZoom,
  onClipboard,
  onRectsChange,
}: IframeCanvasProps) {
  const { t } = useTranslation("editor");
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isReady, setIsReady] = useState(false);
  const [handshakeFailed, setHandshakeFailed] = useState(false);
  /** Changing it remounts the iframe, which is how a failed handshake is retried */
  const [frameKey, setFrameKey] = useState(0);
  const watchdogRef = useRef<HandshakeWatchdog | null>(null);
  const colorScheme = useComputedColorScheme();
  const setCanvasSize = usePageEditorStore((s) => s.setCanvasSize);
  // Presence on the canvas: other people's selections, pointers and scroll
  const currentPageId = usePageEditorStore((s) => s.currentPageId);
  const canvasSize = usePageEditorStore((s) => s.canvasSize);
  const [canvasScrollY, setCanvasScrollY] = useState(0);
  const [rects, setRects] = useState<Record<string, NodeRect>>({});
  const peers = useCollabStore((s) => s.peers);
  const followingId = useCollabStore((s) => s.followingId);
  const themeFontMap = useThemeFontMap();

  // Merge page-level font map (from node ff props) with theme-level font map
  // so the iframe can resolve both node fonts AND theme fonts
  const mergedFontFamilyMap = useMemo(
    () => ({ ...fontFamilyMap, ...themeFontMap }),
    [fontFamilyMap, themeFontMap],
  );

  // Reset canvasSize when unmounting so sidebar footer falls back to container rect
  useEffect(() => {
    return () => setCanvasSize(null);
  }, [setCanvasSize]);

  // Get theme data for the iframe
  // Uses the ThemeDataContext which resolves from all sources (server queries, local, store)
  // This already includes preview overrides when in theme editor mode
  const contextThemeData = useCurrentThemeData();
  // Also read store preview overrides for live theme editor preview
  const previewOverrides = useThemeEditorStore((s) => s.previewOverrides);

  const effectiveThemeJson = useMemo(() => {
    if (!contextThemeData) return null;
    // If there are preview overrides from theme editor, merge them
    // (ProviderMantine context already includes them, but this ensures
    // reactivity when only previewOverrides change)
    if (previewOverrides) {
      return deepMerge(
        contextThemeData as Record<string, unknown>,
        previewOverrides as Record<string, unknown>,
      ) as Record<string, unknown>;
    }
    return contextThemeData as Record<string, unknown>;
  }, [contextThemeData, previewOverrides]);

  // Resolve canvas background to a CSS colour
  const resolveBackground = useCallback((bg: string): string => {
    if (bg === "body") return "var(--mantine-color-body)";
    return bg;
  }, []);

  // The INIT the canvas gets for every HELLO: always the latest state
  const initMessage = useMemo<CanvasInitMessage>(
    () => ({
      type: "CANVAS_INIT",
      nodesJson,
      themeJson: effectiveThemeJson,
      canvasBackground: resolveBackground(canvasSettings.backgroundColor),
      colorScheme,
      fontFamilyMap: mergedFontFamilyMap,
    }),
    [
      nodesJson,
      effectiveThemeJson,
      canvasSettings.backgroundColor,
      colorScheme,
      mergedFontFamilyMap,
      resolveBackground,
    ],
  );
  const initMessageRef = useRef(initMessage);
  useLayoutEffect(() => {
    initMessageRef.current = initMessage;
  }, [initMessage]);
  // The ghost goes with the INIT answer too, so a reloaded canvas shows the preview it lost
  const ghostRef = useRef(ghost);
  useLayoutEffect(() => {
    ghostRef.current = ghost;
  }, [ghost]);

  // The latest callbacks, read by the message listener (which subscribes once)
  const handlersRef = useRef({
    onNodeClicked,
    onEmptyClick,
    onNodeHovered,
    onNodeContextMenu,
    onEmptyContextMenu,
    onNodeDoubleClicked,
    onKeyDown,
    onKeyUp,
    onWheelZoom,
    onClipboard,
    onRectsChange,
  });
  useLayoutEffect(() => {
    handlersRef.current = {
      onNodeClicked,
      onEmptyClick,
      onNodeHovered,
      onNodeContextMenu,
      onEmptyContextMenu,
      onNodeDoubleClicked,
      onKeyDown,
      onKeyUp,
      onWheelZoom,
      onClipboard,
      onRectsChange,
    };
  });

  // ─── Handshake watchdog ───────────────────────────────────────────
  useEffect(() => {
    const watchdog = createHandshakeWatchdog({
      timeoutMs: CANVAS_HANDSHAKE_TIMEOUT_MS,
      maxAttempts: CANVAS_HANDSHAKE_ATTEMPTS,
      onRetry: () => setFrameKey((key) => key + 1),
      onGiveUp: () => setHandshakeFailed(true),
    });
    watchdogRef.current = watchdog;
    return () => {
      watchdog.dispose();
      watchdogRef.current = null;
    };
  }, []);

  // ─── Listen for messages from the iframe ──────────────────────────
  useEffect(() => {
    const unsubscribe = onBridgeMessage<CanvasToParentMessage>((msg) => {
      const handlers = handlersRef.current;
      switch (msg.type) {
        case "CANVAS_HELLO":
          // The canvas listens now: answer with the current state (idempotent)
          sendToCanvas(iframeRef.current, initMessageRef.current);
          sendToCanvas(iframeRef.current, { type: "CANVAS_SET_GHOST", ghost: ghostRef.current });
          break;
        case "CANVAS_READY":
          watchdogRef.current?.ready();
          setHandshakeFailed(false);
          setIsReady(true);
          break;
        case "CANVAS_NODE_CLICKED":
          // A local interaction stops following someone
          useCollabStore.getState().setFollowing(null);
          handlers.onNodeClicked(msg.nodeId, msg.ctrlKey);
          break;
        case "CANVAS_CLICKED_EMPTY":
          useCollabStore.getState().setFollowing(null);
          handlers.onEmptyClick();
          break;
        case "CANVAS_POINTER":
          useCollabStore.getState().setLocalCursor({ x: msg.x, y: msg.y });
          break;
        case "CANVAS_POINTER_LEAVE":
          useCollabStore.getState().setLocalCursor(null);
          break;
        case "CANVAS_SCROLL":
          setCanvasScrollY(msg.y);
          break;
        case "CANVAS_NODE_RECTS":
          setRects(msg.rects);
          handlers.onRectsChange?.(msg.rects);
          break;
        case "CANVAS_NODE_HOVERED":
          handlers.onNodeHovered?.(msg.nodeId);
          break;
        case "CANVAS_NODE_CONTEXT_MENU":
          handlers.onNodeContextMenu?.(msg.nodeId, msg.x, msg.y);
          break;
        case "CANVAS_EMPTY_CONTEXT_MENU":
          handlers.onEmptyContextMenu?.(msg.x, msg.y);
          break;
        case "CANVAS_NODE_DOUBLE_CLICKED":
          handlers.onNodeDoubleClicked?.(msg.nodeId, msg.rect, msg.style);
          break;
        case "CANVAS_KEYDOWN":
          handlers.onKeyDown?.(msg);
          break;
        case "CANVAS_KEYUP":
          handlers.onKeyUp?.(msg);
          break;
        case "CANVAS_WHEEL_ZOOM":
          handlers.onWheelZoom?.(msg.deltaY, msg.clientX);
          break;
        case "CANVAS_CLIPBOARD":
          handlers.onClipboard?.(msg.action, msg.text);
          break;
        case "CANVAS_RESIZE":
          setCanvasSize({ width: msg.width, height: msg.height });
          break;
      }
    });

    return unsubscribe;
  }, [setCanvasSize]);

  // Each load of the iframe waits for the canvas to say HELLO; the watchdog runs meanwhile
  const handleIframeLoad = useCallback(() => {
    setIsReady(false);
    watchdogRef.current?.arm();
  }, []);

  const retryCanvas = useCallback(() => {
    setHandshakeFailed(false);
    watchdogRef.current?.ready();
    setFrameKey((key) => key + 1);
  }, []);

  // ─── Sync nodesJson changes ───────────────────────────────────────
  useEffect(() => {
    if (!isReady) return;
    sendToCanvas(iframeRef.current, {
      type: "CANVAS_UPDATE_NODES",
      nodesJson,
    });
  }, [nodesJson, isReady]);

  // ─── Sync outlined node ───────────────────────────────────────────
  useEffect(() => {
    if (!isReady) return;
    sendToCanvas(iframeRef.current, {
      type: "CANVAS_SET_OUTLINED",
      nodeId: outlinedNodeId,
    });
  }, [outlinedNodeId, isReady]);

  // ─── Sync selected node ──────────────────────────────────────────
  useEffect(() => {
    if (!isReady) return;
    sendToCanvas(iframeRef.current, {
      type: "CANVAS_SET_SELECTED",
      nodeId: selectedNodeId,
    });
  }, [selectedNodeId, isReady]);

  // ─── Sync the AI ghost preview (drawn only; the page document is untouched) ───
  useEffect(() => {
    if (!isReady) return;
    sendToCanvas(iframeRef.current, { type: "CANVAS_SET_GHOST", ghost });
  }, [ghost, isReady]);

  // ─── Sync preview props ──────────────────────────────────────────
  useEffect(() => {
    if (!isReady) return;
    sendToCanvas(iframeRef.current, {
      type: "CANVAS_SET_PREVIEW_PROPS",
      previewProps,
    });
  }, [previewProps, isReady]);

  // ─── Sync theme changes ──────────────────────────────────────────
  useEffect(() => {
    if (!isReady) return;
    sendToCanvas(iframeRef.current, {
      type: "CANVAS_UPDATE_THEME",
      themeJson: effectiveThemeJson,
    });
  }, [effectiveThemeJson, isReady]);

  // ─── Sync background changes ─────────────────────────────────────
  useEffect(() => {
    if (!isReady) return;
    sendToCanvas(iframeRef.current, {
      type: "CANVAS_UPDATE_BACKGROUND",
      canvasBackground: resolveBackground(canvasSettings.backgroundColor),
    });
  }, [canvasSettings.backgroundColor, isReady, resolveBackground]);

  // ─── Sync color scheme ────────────────────────────────────────────
  useEffect(() => {
    if (!isReady) return;
    sendToCanvas(iframeRef.current, {
      type: "CANVAS_UPDATE_COLOR_SCHEME",
      colorScheme,
    });
  }, [colorScheme, isReady]);

  // ─── Sync font map ───────────────────────────────────────────────
  useEffect(() => {
    if (!isReady) return;
    sendToCanvas(iframeRef.current, {
      type: "CANVAS_UPDATE_FONT_MAP",
      fontFamilyMap: mergedFontFamilyMap,
    });
  }, [mergedFontFamilyMap, isReady]);

  // ─── Mirror @font-face CSS from parent to iframe ─────────────────
  // Fonts are injected into parent <head> as <style data-fontsource="id">.
  // The iframe has its own document, so we mirror them via postMessage.
  useEffect(() => {
    if (!isReady) return;

    // Collect and send all existing font styles
    const collectAndSend = () => {
      const styles = document.querySelectorAll<HTMLStyleElement>("style[data-fontsource]");
      if (styles.length === 0) return;
      const fonts = Array.from(styles).map((el) => ({
        fontId: el.getAttribute("data-fontsource") ?? "",
        css: el.textContent ?? "",
      }));
      sendToCanvas(iframeRef.current, { type: "CANVAS_INJECT_FONT_CSS", fonts });
    };

    // Send existing fonts immediately
    collectAndSend();

    // Watch for new font styles added to parent <head>
    const observer = new MutationObserver((mutations) => {
      const newFonts: Array<{ fontId: string; css: string }> = [];
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node instanceof HTMLStyleElement && node.hasAttribute("data-fontsource")) {
            newFonts.push({
              fontId: node.getAttribute("data-fontsource") ?? "",
              css: node.textContent ?? "",
            });
          }
        }
      }
      if (newFonts.length > 0) {
        sendToCanvas(iframeRef.current, { type: "CANVAS_INJECT_FONT_CSS", fonts: newFonts });
      }
    });

    observer.observe(document.head, { childList: true });
    return () => observer.disconnect();
  }, [isReady]);

  // ─── Rects: other people's selections and the editor's own overlays ─
  // The canvas keeps the rects of every node the parent names, fresh on scroll and resize
  const remoteIds = useMemo(() => {
    if (!currentPageId) return [];
    const ids = new Set<string>();
    for (const entry of peersAt(peers, { kind: "page", id: currentPageId })) {
      for (const id of entry.state?.selection ?? []) ids.add(id);
    }
    return [...ids];
  }, [peers, currentPageId]);
  const highlightKey = [...new Set([...remoteIds, ...(highlightedNodeIds ?? [])])].sort().join(",");

  useEffect(() => {
    if (!isReady) return;
    sendToCanvas(iframeRef.current, {
      type: "CANVAS_REPORT_RECTS",
      nodeIds: highlightKey === "" ? [] : highlightKey.split(","),
    });
  }, [highlightKey, isReady]);

  // ─── Follow mode: keep the followed person's pointer in view ─────
  const followed = followingId ? peers[followingId] : undefined;
  const followedY =
    followed?.state &&
    currentPageId &&
    followed.state.location.kind === "page" &&
    followed.state.location.id === currentPageId
      ? (followed.state.cursor?.y ?? null)
      : null;

  useEffect(() => {
    if (!isReady || followedY === null) return;
    sendToCanvas(iframeRef.current, { type: "CANVAS_SCROLL_TO", y: followedY });
  }, [followedY, isReady]);

  // ─── Device width ────────────────────────────────────────────────
  const legacyPresetWidth = VIEWPORT_PRESETS[viewportIndex]?.width ?? null;
  const width = frameWidth !== undefined ? frameWidth : legacyPresetWidth;
  const framed = width !== null;

  // Build canvas URL (uses Vite multi-page entry)
  const canvasUrl = "/canvas.html";

  return (
    <Box
      style={{
        height: fill ? "100%" : "100vh",
        width: "100%",
        overflow: fill ? "hidden" : "auto",
        position: "relative",
        backgroundColor: "light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-7))",
        display: "flex",
        justifyContent: "center",
      }}
    >
      {!isReady && !handshakeFailed && (
        <Center
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 10,
            backgroundColor: "light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-7))",
          }}
        >
          <Loader size="lg" />
        </Center>
      )}

      {handshakeFailed && (
        <Center
          role="alert"
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 10,
            backgroundColor: "light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-7))",
          }}
        >
          <Group>
            <Text c="red" fw={500}>
              {t("canvasLoadFailed")}
            </Text>
            <Button variant="default" size="xs" onClick={retryCanvas}>
              {t("canvasRetry")}
            </Button>
          </Group>
        </Center>
      )}

      <Box
        style={{
          position: "relative",
          width: framed ? `${width}px` : "100%",
          height: "100%",
          minHeight: "100%",
          flexShrink: 0,
        }}
      >
        <iframe
          key={frameKey}
          ref={iframeRef}
          src={canvasUrl}
          onLoad={handleIframeLoad}
          title="Page Canvas"
          style={{
            // A ring instead of a border: a border would add 2 px to the device width
            boxShadow: framed ? "0 0 0 1px var(--mantine-color-default-border)" : "none",
            width: "100%",
            height: "100%",
            minHeight: "100%",
            backgroundColor: "transparent",
            display: "block",
          }}
        />
        {currentPageId && isReady && (
          <CanvasPresence
            location={{ kind: "page", id: currentPageId }}
            canvasWidth={canvasSize?.width ?? width ?? 0}
            scrollY={canvasScrollY}
            rects={rects}
          />
        )}
      </Box>
    </Box>
  );
}
