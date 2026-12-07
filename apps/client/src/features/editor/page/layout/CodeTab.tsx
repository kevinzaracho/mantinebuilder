/**
 * The Code tab of the right panel: the React + Mantine code of the selected component, or of the
 * whole page when nothing is selected. Read-only, with copy and download. It is lazy-loaded (the
 * code generator is large), and it is generated from the live page, unsaved changes included.
 */

import { Alert, Stack, Text } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { PageNode } from "@shared/schemas";
import { buildPageCode } from "@features/export/lib/code";
import { collectNodeFontIds } from "@features/export/lib/fonts";
import { useExportFonts } from "@features/export/hooks/useExportFonts";
import { ExportCodePanel } from "@features/export/components/ExportCodePanel";

export interface CodeTabProps {
  /** The page's nodes (what the canvas shows) */
  nodes: PageNode[];
  /** The selected node, or null for the whole page */
  selected: PageNode | null;
  pageName: string;
  canvasBackground: string | undefined;
}

export function CodeTab({ nodes, selected, pageName, canvasBackground }: CodeTabProps) {
  const { t } = useTranslation("editor");
  const scoped = useMemo(() => (selected ? [selected] : nodes), [selected, nodes]);
  const fontIds = useMemo(() => [...collectNodeFontIds(scoped)], [scoped]);
  const fonts = useExportFonts(fontIds);

  const generated = useMemo(() => {
    if (scoped.length === 0 || fonts.isLoading) return undefined;
    try {
      return buildPageCode({
        name: pageName,
        nodes: scoped,
        canvasBackground,
        language: "tsx",
        resolveFontFamily: fonts.resolve,
      });
    } catch {
      return null;
    }
  }, [scoped, fonts.isLoading, fonts.resolve, pageName, canvasBackground]);

  if (scoped.length === 0) {
    return (
      <Alert color="gray" variant="light" icon={<IconInfoCircle size={16} aria-hidden />}>
        {t("layout.codeEmpty")}
      </Alert>
    );
  }

  if (generated === null) {
    return (
      <Alert color="red" variant="light">
        {t("layout.codeError")}
      </Alert>
    );
  }

  return (
    <Stack gap="xs">
      <Text size="xs" c="dimmed">
        {selected ? t("layout.codeScopeSelection") : t("layout.codeScopePage")}
      </Text>
      {generated === undefined ? (
        <Text size="sm" c="dimmed" component="output">
          {t("layout.codePreparing")}
        </Text>
      ) : (
        <ExportCodePanel
          path={generated.path}
          code={generated.code}
          dependencies={generated.dependencies}
        />
      )}
    </Stack>
  );
}
