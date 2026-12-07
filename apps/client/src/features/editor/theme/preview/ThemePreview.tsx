/**
 * Preview tab: the component gallery and the real layouts, drawn with the theme being edited.
 * Each pane gets its own scoped theme, so light and dark can sit side by side.
 */

import { useState } from "react";
import { Group, SegmentedControl, SimpleGrid, Stack, Text } from "@mantine/core";
import { Examples } from "@mantinebuilder/examples";
import type { ExamplesLocale } from "@mantinebuilder/examples";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../hooks/useThemeEditorContext";
import { RealLayouts } from "./RealLayouts";
import { ThemeScope } from "./ThemeScope";
import { usePreviewMantineTheme } from "./usePreviewMantineTheme";

type PreviewContent = "components" | "layouts";
type PreviewMode = "both" | "light" | "dark";

export function ThemePreview() {
  const { t, i18n } = useTranslation("themeEditor");
  const { effectiveThemeData } = useThemeEditorContext();
  const [content, setContent] = useState<PreviewContent>("components");
  const [mode, setMode] = useState<PreviewMode>("both");

  const theme = usePreviewMantineTheme(effectiveThemeData);
  const locale: ExamplesLocale = i18n.language.startsWith("es") ? "es" : "en";
  const schemes = mode === "both" ? (["light", "dark"] as const) : ([mode] as const);

  return (
    <Stack gap="md">
      <Group justify="space-between" gap="sm" wrap="wrap">
        <SegmentedControl
          aria-label={t("preview.content")}
          value={content}
          onChange={(value) => setContent(value as PreviewContent)}
          data={[
            { label: t("preview.components"), value: "components" },
            { label: t("preview.layouts"), value: "layouts" },
          ]}
        />
        <SegmentedControl
          aria-label={t("preview.mode")}
          value={mode}
          onChange={(value) => setMode(value as PreviewMode)}
          data={[
            { label: t("preview.sideBySide"), value: "both" },
            { label: t("preview.light"), value: "light" },
            { label: t("preview.dark"), value: "dark" },
          ]}
        />
      </Group>

      {content === "layouts" ? (
        <Text size="sm" c="dimmed">
          {t("preview.layoutsText")}
        </Text>
      ) : null}

      <SimpleGrid cols={{ base: 1, lg: schemes.length === 2 ? 2 : 1 }} spacing="md">
        {schemes.map((scheme) => (
          <ThemeScope
            key={scheme}
            theme={theme}
            scheme={scheme}
            label={scheme === "light" ? t("preview.lightLabel") : t("preview.darkLabel")}
          >
            {content === "components" ? <Examples locale={locale} /> : <RealLayouts />}
          </ThemeScope>
        ))}
      </SimpleGrid>
    </Stack>
  );
}
