/**
 * Preview mode: the page full screen, without the editor's panels, in a canvas that cannot be
 * changed. A device switch shows it at phone and tablet widths, and a link to share a preview is
 * one click away. Escape leaves the preview.
 *
 * The page renders in the same isolated iframe as the editor's canvas, so entering and leaving the
 * preview stays instant.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Paper,
  SegmentedControl,
  Text,
  Tooltip,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconEye, IconLink, IconX } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useMutationCreatePreview, getPreviewUrl } from "@features/pages/api";
import { usePageFonts } from "@hooks/fonts/use-page-fonts";
import { IframeCanvas } from "../iframe/IframeCanvas";
import { presetWidth } from "../iframe/viewport-presets";

export interface PreviewModeWrapperProps {
  pageId: string;
  isLocalProject: boolean;
  /** Called when the user leaves the preview */
  onExit: () => void;
}

type PreviewDevice = "desktop" | "tablet" | "mobile";

export function PreviewModeWrapper({ pageId, isLocalProject, onExit }: PreviewModeWrapperProps) {
  const { t } = useTranslation("editor");
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const createPreview = useMutationCreatePreview();

  // Get page data from store
  const nodesJson = usePageEditorStore((s) => s.nodesJson);
  const canvasSettings = usePageEditorStore((s) => s.canvasSettings);
  const currentPageName = usePageEditorStore((s) => s.currentPageName);

  // A selection from the editor must not outlive the switch to a read-only view
  useEffect(() => {
    usePageEditorStore.getState().selectNode(null);
  }, []);

  // Load fonts for the preview iframe
  const previewFontIds = useMemo(() => [] as string[], []);
  const { fontFamilyMap } = usePageFonts(nodesJson, previewFontIds);

  // Escape leaves the preview, from the page and from the frame
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onExit();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onExit]);

  const noop = useCallback(() => {}, []);
  const noopClick = useCallback((_id: string, _ctrl: boolean) => {}, []);
  const onFrameKey = useCallback(
    (key: { key: string }) => {
      if (key.key === "Escape") onExit();
    },
    [onExit],
  );

  const shareLink = async () => {
    try {
      const preview = await createPreview.mutateAsync({ pageId });
      await navigator.clipboard.writeText(getPreviewUrl(preview.id));
      notifications.show({
        title: t("linkCopied", "Link copied!"),
        message: t("previewLinkCopied", "Preview link copied to clipboard"),
        color: "green",
      });
    } catch (error) {
      notifications.show({
        title: t("error", "Error"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const frameWidth = device === "desktop" ? null : (presetWidth(device) ?? null);

  return (
    <Box
      component="section"
      aria-label={t("previewScreen.region")}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        display: "flex",
        flexDirection: "column",
        backgroundColor: "light-dark(var(--mantine-color-gray-1), var(--mantine-color-dark-8))",
      }}
    >
      <Paper
        shadow="md"
        radius="xl"
        withBorder
        px="sm"
        py={6}
        style={{
          position: "absolute",
          top: 12,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 5,
        }}
      >
        <Group gap="sm" wrap="nowrap">
          <IconEye size={18} aria-hidden />
          <Text size="sm" fw={500} truncate maw={220}>
            {t("previewMode", "Preview Mode")}
            {currentPageName && ` · ${currentPageName}`}
          </Text>
          <SegmentedControl
            size="xs"
            aria-label={t("previewScreen.device")}
            value={device}
            onChange={(value) => setDevice(value as PreviewDevice)}
            data={[
              { value: "desktop", label: t("stage.device.desktop") },
              { value: "tablet", label: t("stage.device.tablet") },
              { value: "mobile", label: t("stage.device.mobile") },
            ]}
          />
          {!isLocalProject && (
            <Button
              variant="light"
              size="compact-sm"
              leftSection={<IconLink size={14} aria-hidden />}
              loading={createPreview.isPending}
              onClick={() => void shareLink()}
            >
              {t("previewScreen.copyLink")}
            </Button>
          )}
          <Tooltip label={t("previewScreen.exit")} withArrow>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={t("previewScreen.exit")}
              onClick={onExit}
            >
              <IconX size={16} aria-hidden />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Paper>

      <Box style={{ flex: 1, minHeight: 0, paddingTop: 56 }}>
        <IframeCanvas
          fill
          frameWidth={frameWidth}
          nodesJson={nodesJson}
          selectedNodeId={null}
          outlinedNodeId={null}
          canvasSettings={canvasSettings}
          fontFamilyMap={fontFamilyMap}
          previewProps={null}
          onNodeClicked={noopClick}
          onEmptyClick={noop}
          onKeyDown={onFrameKey}
        />
      </Box>
    </Box>
  );
}
