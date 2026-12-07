import { useMemo } from "react";
import { Box, Center, Loader, Stack, Text } from "@mantine/core";
import { useQueryPageDetails } from "../api/queryPageDetails";
import { IframeCanvas } from "@features/editor/page/iframe/IframeCanvas";
import { usePageFonts } from "@renderer/fonts/use-page-fonts";
import type { PageNode } from "@mantinebuilder/shared/schemas";
import type { CanvasSettings } from "@features/pages/store/pageEditorStore";

interface PagePreviewProps {
  pageId: string;
}

export function PagePreview({ pageId }: PagePreviewProps) {
  const { queryPageDetails } = useQueryPageDetails({ pageId });

  // Normalize nodesJson to always be an array
  const nodes: PageNode[] = useMemo(() => {
    const raw = queryPageDetails.data?.nodesJson;
    if (!raw) return [];
    return Array.isArray(raw) ? raw : [raw];
  }, [queryPageDetails.data?.nodesJson]);

  // Load fonts used in the page
  const { fontFamilyMap } = usePageFonts(nodes);

  const canvasSettings: CanvasSettings = useMemo(() => {
    const settings = queryPageDetails.data?.settings;
    return {
      backgroundColor: settings?.canvas?.backgroundColor ?? "body",
    };
  }, [queryPageDetails.data?.settings]);

  if (queryPageDetails.isPending) {
    return (
      <Center h="100%">
        <Loader size="lg" />
      </Center>
    );
  }

  if (queryPageDetails.isError || !queryPageDetails.data) {
    return (
      <Center h="100%">
        <Text c="dimmed">Unable to load page preview</Text>
      </Center>
    );
  }

  if (nodes.length === 0) {
    return (
      <Center h="100%">
        <Stack align="center" gap="xs">
          <Text c="dimmed">This page is empty</Text>
        </Stack>
      </Center>
    );
  }

  return (
    <Box key={pageId} style={{ width: "100%", height: "100%", position: "relative" }}>
      <IframeCanvas
        nodesJson={nodes}
        selectedNodeId={null}
        outlinedNodeId={null}
        canvasSettings={canvasSettings}
        fontFamilyMap={fontFamilyMap}
        previewProps={null}
        viewportIndex={0}
        onNodeClicked={() => {}}
        onEmptyClick={() => {}}
      />
    </Box>
  );
}
