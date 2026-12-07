import { Tabs, TabsList, TabsPanel, TabsTab } from "@mantine/core";
import { useLocalStorage } from "@mantine/hooks";
import { IconBox, IconFileCode, IconPalette } from "@tabler/icons-react";
import { useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { ExportLanguage, ExportTab, ExportTarget } from "../types";
import { PageExportTab } from "./PageExportTab";
import { ProjectExportTab } from "./ProjectExportTab";
import { ThemeExportTab } from "./ThemeExportTab";

const LANGUAGE_STORAGE_KEY = "mantinebuilder:export-language";

function isTab(value: string | null): value is ExportTab {
  return value === "page" || value === "theme" || value === "project";
}

export interface ExportDialogProps {
  target: ExportTarget;
}

const scrollingPanel: CSSProperties = { flex: 1, minHeight: 0, overflowY: "auto" };

/** Content of the export modal: page, theme and project tabs. */
export function ExportDialog({ target }: ExportDialogProps) {
  const { t } = useTranslation("export");
  const [tab, setTab] = useState<ExportTab>(target.initialTab);
  // One language for page and theme, remembered between visits.
  const [language, setLanguage] = useLocalStorage<ExportLanguage>({
    key: LANGUAGE_STORAGE_KEY,
    defaultValue: "tsx",
    deserialize: (value) => (value === "jsx" ? "jsx" : "tsx"),
  });

  return (
    <Tabs
      value={tab}
      onChange={(value) => {
        if (isTab(value)) setTab(value);
      }}
      keepMounted={false}
      style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
    >
      <TabsList>
        <TabsTab value="page" leftSection={<IconFileCode size={16} />}>
          {t("tabPage", { language: language.toUpperCase() })}
        </TabsTab>
        <TabsTab value="theme" leftSection={<IconPalette size={16} />}>
          {t("tabTheme")}
        </TabsTab>
        <TabsTab value="project" leftSection={<IconBox size={16} />}>
          {t("tabProject")}
        </TabsTab>
      </TabsList>

      {/* Each panel scrolls inside the dialog, so a tall export never pushes its footer out */}
      <TabsPanel value="page" pt="md" style={scrollingPanel}>
        <PageExportTab target={target} language={language} onLanguageChange={setLanguage} />
      </TabsPanel>
      <TabsPanel value="theme" pt="md" style={scrollingPanel}>
        <ThemeExportTab target={target} language={language} onLanguageChange={setLanguage} />
      </TabsPanel>
      <TabsPanel value="project" pt="md" style={scrollingPanel}>
        <ProjectExportTab target={target} />
      </TabsPanel>
    </Tabs>
  );
}
