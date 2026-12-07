import { Alert, Group, Select, Skeleton, Stack } from "@mantine/core";
import { IconAlertCircle, IconInfoCircle } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useExportFonts } from "../hooks/useExportFonts";
import { useExportPageList, usePageSource } from "../hooks/useExportSources";
import { buildPageCode } from "../lib/code";
import { collectNodeFontIds } from "../lib/fonts";
import type { ExportLanguage, ExportTarget } from "../types";
import { ExportCodePanel } from "./ExportCodePanel";
import { LanguageToggle } from "./LanguageToggle";

export interface PageExportTabProps {
  target: ExportTarget;
  language: ExportLanguage;
  onLanguageChange: (language: ExportLanguage) => void;
}

export function PageExportTab({ target, language, onLanguageChange }: PageExportTabProps) {
  const { t } = useTranslation("export");
  const list = useExportPageList(target);
  const [chosenId, setChosenId] = useState<string | null>(null);

  // The page open in the editor first, then whatever the project lists first.
  const pageId = chosenId ?? target.pageId ?? list.pages[0]?.id;
  const source = usePageSource(target, pageId);

  const page = source.status === "ready" ? source.value : undefined;
  const fontIds = useMemo(() => (page ? [...collectNodeFontIds(page.nodes)] : []), [page]);
  const fonts = useExportFonts(fontIds);

  const generated = useMemo(() => {
    if (page === undefined || fonts.isLoading) return undefined;
    try {
      return buildPageCode({
        name: page.name,
        nodes: page.nodes,
        canvasBackground: page.settings?.canvas?.backgroundColor,
        language,
        resolveFontFamily: fonts.resolve,
      });
    } catch {
      return null;
    }
  }, [page, fonts.isLoading, fonts.resolve, language]);

  if (pageId === undefined) {
    if (list.isPending) return <Skeleton height={240} radius="sm" aria-label={t("preparing")} />;
    return (
      <Alert color="blue" icon={<IconInfoCircle size={16} />}>
        {t("noPages")}
      </Alert>
    );
  }

  return (
    <Stack gap="sm">
      <Group justify="space-between" align="flex-end" gap="sm">
        {list.pages.length > 1 ? (
          <Select
            label={t("pageToExport")}
            size="xs"
            allowDeselect={false}
            data={list.pages.map((item) => ({ value: item.id, label: item.name }))}
            value={pageId}
            onChange={setChosenId}
            style={{ minWidth: 220 }}
          />
        ) : (
          <span />
        )}
        <LanguageToggle kind="page" value={language} onChange={onLanguageChange} />
      </Group>

      {source.status === "error" || generated === null ? (
        <Alert color="red" icon={<IconAlertCircle size={16} />}>
          {source.status === "error" ? t("loadError") : t("generateError")}
        </Alert>
      ) : generated === undefined ? (
        <Skeleton height={240} radius="sm" aria-label={t("preparing")} />
      ) : (
        <>
          {page?.nodes.length === 0 && (
            <Alert color="yellow" icon={<IconInfoCircle size={16} />}>
              {t("emptyPage")}
            </Alert>
          )}
          <ExportCodePanel
            path={generated.path}
            code={generated.code}
            dependencies={generated.dependencies}
          />
        </>
      )}
    </Stack>
  );
}
