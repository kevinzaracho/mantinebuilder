/**
 * Overlay above the canvas iframe: other people's cursors (arrow and name, smoothly moved, hidden
 * when idle), outlines of the nodes they selected, and a frame in their colour while this editor
 * follows them. The overlay is decorative: names are announced elsewhere (aria-live).
 */

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Box, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useCollabStore, type PeerEntry } from "../collab-store";
import {
  claudeTagAnchor,
  cursorToViewport,
  isCursorVisible,
  isGenerating,
  peersAt,
  type PresenceLocation,
} from "../presence-view";

export interface NodeRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface CanvasPresenceProps {
  /** This editor's location (page or theme); only people here are shown */
  location: PresenceLocation;
  /** Width of the canvas in px (the iframe's visible width) */
  canvasWidth: number;
  /** Vertical scroll of the canvas document in px */
  scrollY: number;
  /** Node rects in the iframe's viewport, keyed by node id */
  rects: Record<string, NodeRect>;
  /** Clock for the idle check; defaults to a one second tick */
  now?: number;
}

const POINTER_PATH = "M1 1 L1 13 L4.5 10 L7 15 L9 14 L6.5 9 L11 9 Z";

export function CanvasPresence({
  location,
  canvasWidth,
  scrollY,
  rects,
  now,
}: CanvasPresenceProps) {
  const peers = useCollabStore((s) => s.peers);
  const followingId = useCollabStore((s) => s.followingId);
  const tick = useTick(now === undefined);
  const clock = now ?? tick;

  const { t } = useTranslation("collab");
  const here = useMemo(() => peersAt(peers, location), [peers, location]);
  const cursors = here.filter((entry) => isCursorVisible(entry, clock));
  const claudeTags = here.flatMap((entry) => {
    if (!isGenerating(entry)) return [];
    const at = claudeTagAnchor(entry, {
      rects,
      canvas: { width: canvasWidth, scrollY },
      now: clock,
    });
    return at ? [{ entry, at }] : [];
  });
  const selections = here.flatMap((entry) =>
    (entry.state?.selection ?? []).flatMap((nodeId) => {
      const rect = rects[nodeId];
      return rect ? [{ nodeId, rect, entry }] : [];
    }),
  );
  const followed: PeerEntry | undefined = followingId ? peers[followingId] : undefined;

  return (
    <Box aria-hidden style={overlayStyle}>
      {selections.map(({ nodeId, rect, entry }) => (
        <Box
          key={`${entry.peer.clientId}:${nodeId}`}
          style={{
            position: "absolute",
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            outline: `2px solid ${entry.peer.color}`,
            outlineOffset: 1,
            borderRadius: 3,
            pointerEvents: "none",
          }}
        >
          <Text
            component="span"
            span
            size="xs"
            style={{ ...tagStyle, background: entry.peer.color, top: -18, left: -2 }}
          >
            {entry.peer.name}
          </Text>
        </Box>
      ))}

      {cursors.map((entry) => {
        const cursor = entry.state?.cursor;
        if (!cursor) return null;
        const at = cursorToViewport(cursor, { width: canvasWidth, scrollY });
        return (
          <Box
            key={entry.peer.clientId}
            style={{
              position: "absolute",
              left: at.left,
              top: at.top,
              pointerEvents: "none",
              zIndex: 5,
              transition: "left 120ms linear, top 120ms linear",
              display: "flex",
              alignItems: "flex-start",
              gap: 4,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" focusable="false">
              <path d={POINTER_PATH} fill={entry.peer.color} stroke="white" strokeWidth="1" />
            </svg>
            <Text component="span" size="xs" style={tagStyle} c="white" bg={entry.peer.color}>
              {entry.peer.name}
            </Text>
          </Box>
        );
      })}

      {claudeTags.map(({ entry, at }) => (
        <Text
          key={`claude:${entry.peer.clientId}`}
          component="span"
          size="xs"
          data-claude-tag={entry.peer.clientId}
          style={{
            ...tagStyle,
            position: "absolute",
            left: at.left,
            top: at.top - 20,
            zIndex: 6,
            background: entry.peer.color,
          }}
          c="white"
        >
          {t("claude.editing")}
        </Text>
      ))}

      {followed && (
        <Box
          data-following={followed.peer.clientId}
          style={{
            position: "absolute",
            inset: 0,
            outline: `3px solid ${followed.peer.color}`,
            outlineOffset: -3,
            pointerEvents: "none",
          }}
        />
      )}
    </Box>
  );
}

/** Re-renders once a second, so idle cursors disappear without any other update. */
function useTick(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const handle = globalThis.setInterval(() => setNow(Date.now()), 1_000);
    return () => globalThis.clearInterval(handle);
  }, [enabled]);
  return now;
}

const overlayStyle: CSSProperties = {
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
  overflow: "hidden",
};

const tagStyle: CSSProperties = {
  color: "white",
  padding: "1px 4px",
  borderRadius: 4,
  whiteSpace: "nowrap",
  fontWeight: 600,
  lineHeight: 1.4,
  position: "relative",
};
