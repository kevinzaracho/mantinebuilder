/**
 * Canvas Bridge Protocol
 *
 * Typed message protocol for communication between the parent editor
 * and the iframe canvas. Uses postMessage for cross-frame communication.
 *
 * The iframe renders the page content in isolation (own MantineProvider,
 * own CSS, own React tree), while the parent handles the editor UI
 * (sidebar, inspector, toolbar).
 */

import type { PageNode } from "@mantinebuilder/shared/schemas";

// ─── Parent → Canvas Messages ─────────────────────────────────────────

/**
 * A translucent preview of nodes an AI run is about to insert or replace. It lives only in the
 * canvas: the editor store never sees it, so nothing syncs until the tool input is final.
 */
export interface CanvasGhost {
  /** The container that receives the nodes, or null for the page root (insert) */
  parentId: string | null;
  /** Position among the container's children, or null to append (insert) */
  index: number | null;
  /** The nodes to preview, complete so far */
  nodes: PageNode[];
  /** The node the preview replaces (replace): it is hidden on the canvas while the preview shows */
  replacesId: string | null;
}

export type ParentToCanvasMessage =
  | {
      type: "CANVAS_INIT";
      nodesJson: PageNode[];
      themeJson: Record<string, unknown> | null;
      canvasBackground: string;
      colorScheme: "light" | "dark" | "auto";
      fontFamilyMap: Record<string, string>;
    }
  | {
      type: "CANVAS_UPDATE_NODES";
      nodesJson: PageNode[];
    }
  | {
      /** The AI run's ghost preview, or null to clear it. Never part of the page document. */
      type: "CANVAS_SET_GHOST";
      ghost: CanvasGhost | null;
    }
  | {
      type: "CANVAS_SET_OUTLINED";
      nodeId: string | null;
    }
  | {
      type: "CANVAS_SET_SELECTED";
      nodeId: string | null;
    }
  | {
      type: "CANVAS_SET_PREVIEW_PROPS";
      previewProps: Record<string, Record<string, unknown>> | null;
    }
  | {
      type: "CANVAS_UPDATE_THEME";
      themeJson: Record<string, unknown> | null;
    }
  | {
      type: "CANVAS_UPDATE_BACKGROUND";
      canvasBackground: string;
    }
  | {
      type: "CANVAS_UPDATE_COLOR_SCHEME";
      colorScheme: "light" | "dark" | "auto";
    }
  | {
      type: "CANVAS_UPDATE_FONT_MAP";
      fontFamilyMap: Record<string, string>;
    }
  | {
      type: "CANVAS_INJECT_FONT_CSS";
      /** Array of { fontId, css } for @font-face injection in iframe */
      fonts: Array<{ fontId: string; css: string }>;
    }
  | {
      type: "CANVAS_SET_VIEWPORT";
      width: number | null;
      label: string;
    }
  | {
      type: "CANVAS_DND_START";
      nodeType: string;
      label: string;
    }
  | {
      type: "CANVAS_DND_MOVE";
      x: number;
      y: number;
    }
  | {
      type: "CANVAS_DND_END";
    }
  | {
      type: "CANVAS_DND_CANCEL";
    }
  | {
      /** Scroll the canvas so that `y` (px from the page top) is in view (follow mode) */
      type: "CANVAS_SCROLL_TO";
      y: number;
    }
  | {
      /** Ask for the rects of these nodes; the canvas answers with CANVAS_NODE_RECTS and keeps them fresh */
      type: "CANVAS_REPORT_RECTS";
      nodeIds: string[];
    };

// ─── Canvas → Parent Messages ─────────────────────────────────────────

export type CanvasToParentMessage =
  | {
      type: "CANVAS_READY";
    }
  | {
      type: "CANVAS_NODE_CLICKED";
      nodeId: string;
      ctrlKey: boolean;
    }
  | {
      type: "CANVAS_NODE_HOVERED";
      nodeId: string | null;
    }
  | {
      type: "CANVAS_CLICKED_EMPTY";
    }
  | {
      type: "CANVAS_NODE_CONTEXT_MENU";
      nodeId: string;
      x: number;
      y: number;
    }
  | {
      type: "CANVAS_DND_DROP";
      targetNodeId: string | null;
      position: "before" | "after" | "inside";
      index: number;
    }
  | {
      type: "CANVAS_NODE_RECTS";
      rects: Record<string, { top: number; left: number; width: number; height: number }>;
    }
  | {
      type: "CANVAS_RESIZE";
      width: number;
      height: number;
    }
  | {
      /** Sent once the canvas listens for parent messages; the parent answers with CANVAS_INIT */
      type: "CANVAS_HELLO";
    }
  | {
      /** Pointer position: x is 0..1 of the canvas width, y is px from the page top */
      type: "CANVAS_POINTER";
      x: number;
      y: number;
    }
  | {
      type: "CANVAS_POINTER_LEAVE";
    }
  | {
      /** Current vertical scroll of the canvas document, in px */
      type: "CANVAS_SCROLL";
      y: number;
    }
  | {
      /** A key went down while the canvas has focus, so the editor's shortcuts still work */
      type: "CANVAS_KEYDOWN";
      key: string;
      code: string;
      ctrlKey: boolean;
      metaKey: boolean;
      shiftKey: boolean;
      altKey: boolean;
    }
  | {
      /** A key was released while the canvas has focus (the editor ends its pan mode with it) */
      type: "CANVAS_KEYUP";
      key: string;
      code: string;
    }
  | {
      /** Ctrl/Cmd + wheel or a trackpad pinch: the editor zooms around the pointer */
      type: "CANVAS_WHEEL_ZOOM";
      deltaY: number;
      /** Pointer x in the canvas viewport, px (the iframe's own coordinate) */
      clientX: number;
    }
  | {
      /** Cut or paste in the canvas. Copy is written by the canvas itself from its own state. */
      type: "CANVAS_CLIPBOARD";
      action: "cut" | "paste";
      /** The clipboard text, for paste */
      text?: string;
    }
  | {
      /** Double click on a text node: the editor edits its text in place over the canvas */
      type: "CANVAS_NODE_DOUBLE_CLICKED";
      nodeId: string;
      rect: { top: number; left: number; width: number; height: number };
      style: CanvasTextStyle;
    }
  | {
      /** Right click on the empty canvas (outside every node), in the iframe's viewport */
      type: "CANVAS_EMPTY_CONTEXT_MENU";
      x: number;
      y: number;
    };

/** Typography of a node, read from the canvas, so an inline editor looks like the text it edits */
export interface CanvasTextStyle {
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  fontStyle: string;
  lineHeight: string;
  letterSpacing: string;
  textAlign: string;
  textTransform: string;
  color: string;
  paddingTop: string;
  paddingRight: string;
  paddingBottom: string;
  paddingLeft: string;
  borderRadius: string;
}

// ─── Bridge Utilities ─────────────────────────────────────────────────

/** Message wrapper with source identifier to avoid processing unrelated messages */
export interface BridgeMessage<T = ParentToCanvasMessage | CanvasToParentMessage> {
  source: "mantinebuilder-canvas-bridge";
  payload: T;
}

/** Wrap a message with the bridge source identifier */
export function wrapMessage<T extends ParentToCanvasMessage | CanvasToParentMessage>(
  payload: T,
): BridgeMessage<T> {
  return { source: "mantinebuilder-canvas-bridge", payload };
}

/** Check if a MessageEvent is from our bridge */
export function isBridgeMessage(event: MessageEvent): event is MessageEvent<BridgeMessage> {
  return (
    event.data &&
    typeof event.data === "object" &&
    event.data.source === "mantinebuilder-canvas-bridge"
  );
}

/** Send a message from parent to canvas iframe */
export function sendToCanvas(
  iframe: HTMLIFrameElement | null,
  message: ParentToCanvasMessage,
): void {
  if (!iframe?.contentWindow) return;
  iframe.contentWindow.postMessage(wrapMessage(message), window.location.origin);
}

/** Send a message from canvas iframe to parent */
export function sendToParent(message: CanvasToParentMessage): void {
  if (!window.parent || window.parent === window) return;
  window.parent.postMessage(wrapMessage(message), window.location.origin);
}

/** Subscribe to bridge messages (works in both parent and iframe) */
export function onBridgeMessage<T extends ParentToCanvasMessage | CanvasToParentMessage>(
  handler: (message: T) => void,
): () => void {
  const listener = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    if (isBridgeMessage(event)) {
      handler(event.data.payload as T);
    }
  };
  window.addEventListener("message", listener);
  return () => window.removeEventListener("message", listener);
}
