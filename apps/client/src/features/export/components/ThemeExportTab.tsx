import { Alert, Group, Skeleton, Stack, Text } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useExportFonts } from "../hooks/useExportFonts";
import { useThemeSource } from "../hooks/useExportSources";
import { buildThemeCode } from "../lib/code";
import { collectThemeFontIds } from "../lib/fonts";
import type { ExportLanguage, ExportTarget } from "../types";
import { ExportCodePanel } from "./ExportCodePanel";
import { LanguageToggle } from "./LanguageToggle";

export interface ThemeExportTabProps {
  target: ExportTarget;
  language: ExportLanguage;
  onLanguageChange: (language: ExportLanguage) => void;
}

export function ThemeExportTab({ target, language, onLanguageChange }: ThemeExportTabProps) {
  const { t } = useTranslation("export");
  const source = useThemeSource(target);

  const theme = source.status === "ready" ? source.value : undefined;
  const fontIds = useMemo(() => collectThemeFontIds(theme?.theme), [theme]);
  const fonts = useExportFonts(fontIds);

  const generated = useMemo(() => {
    if (theme === undefined || fonts.isLoading) return undefined;
    try {
      return buildThemeCode({ theme: theme.theme, language, resolveFontFamily: fonts.resolve });
    } catch {
      return null;
    }
  }, [theme, fonts.isLoading, fonts.resolve, language]);

  return (
    <Stack gap="sm">
      <Group justify="space-between" align="flex-start" gap="sm">
        <Stack gap={2}>
          {theme !== undefined && (
            <Text size="sm" fw={500}>
              {t("themeFromProject", { name: theme.name ?? t("noThemeName") })}
            </Text>
          )}
          <Text size="sm" c="dimmed">
            {t("themeHint")}
          </Text>
        </Stack>
        <LanguageToggle kind="theme" value={language} onChange={onLanguageChange} />
      </Group>

      {source.status === "error" || generated === null ? (
        <Alert color="red" icon={<IconAlertCircle size={16} />}>
          {source.status === "error" ? t("loadError") : t("generateError")}
        </Alert>
      ) : generated === undefined ? (
        <Skeleton height={240} radius="sm" aria-label={t("preparing")} />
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
