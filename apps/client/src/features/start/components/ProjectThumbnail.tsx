/**
 * A project's live thumbnail: its home page rendered by the real canvas (the renderer, in an
 * iframe), scaled down to the card width, non-interactive and hidden from assistive tech. It mounts
 * only when the card scrolls near the viewport, so a long list costs one canvas per visible card.
 */

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Center, Skeleton, Stack, Text } from "@mantine/core";
import { useIntersection, useMergedRef } from "@mantine/hooks";
import { IconEyeOff, IconFileOff } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { isBridgeMessage, sendToCanvas, type ParentToCanvasMessage } from "@renderer/canvas-bridge";
import { usePageFonts } from "@renderer/fonts/use-page-fonts";
import {
  useLocalThumbnailSource,
  useRemoteThumbnailSource,
  type ThumbnailSource,
  type ThumbnailStatus,
} from "./useThumbnailSource";
import classes from "./ProjectThumbnail.module.css";

/** The canvas is laid out at a desktop width; the iframe is scaled to fit the card. */
export const CANVAS_THUMBNAIL_WIDTH = 1280;
export const CANVAS_THUMBNAIL_HEIGHT = 800;

const RETRY_INTERVAL_MS = 250;
/** How long a canvas that has loaded gets to answer before the card says it cannot show the page. */
export const CANVAS_ANSWER_TIMEOUT_MS = 10_000;

interface ProjectThumbnailProps {
  projectId: string;
  projectName: string;
  isLocal: boolean;
}

export function ProjectThumbnail({ projectId, projectName, isLocal }: ProjectThumbnailProps) {
  const { t } = useTranslation("start");
  const { ref: intersectionRef, entry } = useIntersection({ rootMargin: "240px" });
  const [latched, setLatched] = useState(false);
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  const mergedRef = useMergedRef(intersectionRef, setElement);

  // Once visible, stay loaded: scrolling back must not flash the card. Storing it while rendering
  // (not in an effect) avoids a second render pass.
  if (entry?.isIntersecting && !latched) setLatched(true);

  useEffect(() => {
    if (!element) return;
    // ResizeObserver reports the initial size as soon as it starts observing.
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  const scale = width > 0 ? width / CANVAS_THUMBNAIL_WIDTH : 0;

  return (
    <Box ref={mergedRef} className={classes.frame} aria-hidden>
      {latched && scale > 0 ? (
        <ThumbnailContent
          projectId={projectId}
          projectName={projectName}
          isLocal={isLocal}
          scale={scale}
          emptyLabel={t("thumbnail.empty")}
          unavailableLabel={t("thumbnail.unavailable")}
        />
      ) : (
        <Skeleton h="100%" w="100%" radius={0} />
      )}
    </Box>
  );
}

interface ThumbnailContentProps {
  projectId: string;
  projectName: string;
  isLocal: boolean;
  scale: number;
  emptyLabel: string;
  unavailableLabel: string;
}

/** Picks the data source once; the two hooks are kept apart so each runs only for its project. */
function ThumbnailContent(props: ThumbnailContentProps) {
  return props.isLocal ? (
    <LocalThumbnailContent {...props} />
  ) : (
    <RemoteThumbnailContent {...props} />
  );
}

function RemoteThumbnailContent(props: ThumbnailContentProps) {
  const status = useRemoteThumbnailSource(props.projectId);
  return <ThumbnailStatusView status={status} {...props} />;
}

function LocalThumbnailContent(props: ThumbnailContentProps) {
  const status = useLocalThumbnailSource(props.projectId);
  return <ThumbnailStatusView status={status} {...props} />;
}

function ThumbnailStatusView({
  status,
  projectName,
  scale,
  emptyLabel,
  unavailableLabel,
}: ThumbnailContentProps & { status: ThumbnailStatus }) {
  if (status.status === "loading") {
    return <Skeleton h="100%" w="100%" radius={0} />;
  }

  if (status.status === "empty") {
    return <ThumbnailMessage icon={<IconFileOff size={28} stroke={1.5} />} label={emptyLabel} />;
  }

  return (
    <CanvasFrame
      title={projectName}
      source={status.source}
      scale={scale}
      unavailableLabel={unavailableLabel}
    />
  );
}

function ThumbnailMessage({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <Center h="100%">
      <Stack gap={4} align="center">
        {icon}
        <Text size="xs" c="dimmed">
          {label}
        </Text>
      </Stack>
    </Center>
  );
}

/**
 * The sandboxed canvas: sends the page, retries until the canvas confirms it is listening. A canvas
 * that loaded but never answers gives up with a message instead of leaving an empty frame that looks
 * like it is still loading. The wait starts at the load, so a slow first load is not a failure.
 */
function CanvasFrame({
  title,
  source,
  scale,
  unavailableLabel,
}: {
  title: string;
  source: ThumbnailSource;
  scale: number;
  unavailableLabel: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const { fontFamilyMap } = usePageFonts(source.nodes);

  const message = useMemo<ParentToCanvasMessage>(
    () => ({
      type: "CANVAS_INIT",
      nodesJson: source.nodes,
      themeJson: source.themeJson,
      canvasBackground: source.canvasBackground,
      colorScheme: "light",
      fontFamilyMap,
    }),
    [source, fontFamilyMap],
  );

  const sendInit = useCallback(() => {
    sendToCanvas(iframeRef.current, message);
  }, [message]);

  // The canvas may not be listening yet when it loads (its listener is set up in an effect), so the
  // page is sent again until the canvas answers. CANVAS_INIT is idempotent.
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (!isBridgeMessage(event)) return;
      if (event.data.payload.type === "CANVAS_READY") setReady(true);
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  useEffect(() => {
    if (ready || unavailable) return;
    const timer = window.setInterval(sendInit, RETRY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [ready, unavailable, sendInit]);

  useEffect(() => {
    if (!loaded || ready) return;
    const timer = window.setTimeout(() => setUnavailable(true), CANVAS_ANSWER_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [loaded, ready]);

  // Once ready, a changed page or theme is pushed again (a fresh CANVAS_INIT replaces the state).
  useEffect(() => {
    if (ready) sendInit();
  }, [ready, sendInit]);

  if (unavailable) {
    return (
      <ThumbnailMessage icon={<IconEyeOff size={28} stroke={1.5} />} label={unavailableLabel} />
    );
  }

  return (
    <iframe
      ref={iframeRef}
      src="/canvas.html"
      title={title}
      tabIndex={-1}
      onLoad={() => {
        setLoaded(true);
        sendInit();
      }}
      className={classes.canvas}
      style={{
        width: CANVAS_THUMBNAIL_WIDTH,
        height: CANVAS_THUMBNAIL_HEIGHT,
        transform: `scale(${scale})`,
        opacity: ready ? 1 : 0,
      }}
    />
  );
}
