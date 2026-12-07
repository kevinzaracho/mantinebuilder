import { Alert, Box, CloseButton, NavLink, ScrollArea, Stack, TextInput } from "@mantine/core";
import { IconEye, IconSearch } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { AiThemeButton } from "@features/ai/components/AiThemeDrawer";
import { ThemeEditorPanel, THEME_SECTION_ICONS, themeSectionDomId } from "./ThemeEditorPanel";
import { ThemeEditorSkeleton } from "./ThemeEditorSkeleton";
import { useThemeEditorStore } from "./store/themeEditorStore";
import { useThemeEditorContext } from "./hooks/useThemeEditorContext";
import { THEME_SECTIONS, type ThemeSection } from "./lib/theme-sections";

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The left panel of the theme editor: AI, settings search, section navigation and the controls.
 * Viewers get the same panel, inert, with a notice.
 */
export function ThemeEditorSidebar() {
  const { t } = useTranslation(["themeEditor", "editor"]);
  const { projectId, themeId } = useParams<{ projectId: string; themeId: string }>();
  const [searchParams] = useSearchParams();
  const isLocalProject = searchParams.get("local") === "true";
  const { queryThemeEditor, readOnly } = useThemeEditorContext();
  const roomMode = useThemeEditorStore((s) => s.syncMode === "room");
  const roomLoaded = useThemeEditorStore((s) => s.roomLoaded);
  const [query, setQuery] = useState("");
  const [activeSection, setActiveSection] = useState<ThemeSection>("colors");

  const scrollToSection = (section: ThemeSection) => {
    setActiveSection(section);
    document.getElementById(themeSectionDomId(section))?.scrollIntoView({
      block: "start",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  const panel = useMemo(() => {
    if (!themeId) {
      return (
        <Alert color="red" title={t("editor:missingTheme")}>
          {t("editor:noThemeIdMessage")}
        </Alert>
      );
    }

    if (queryThemeEditor.isError) {
      return (
        <Alert color="red" title={t("editor:themeError")}>
          {(queryThemeEditor.error as Error)?.message ?? t("editor:unableToLoadTheme")}
        </Alert>
      );
    }

    // In room mode the document arrives with the room snapshot, not the REST query.
    const loading = roomMode ? !roomLoaded : queryThemeEditor.isPending;
    if (loading) {
      return <ThemeEditorSkeleton />;
    }

    return (
      <Box inert={readOnly || undefined}>
        <ThemeEditorPanel query={query} onClearSearch={() => setQuery("")} />
      </Box>
    );
  }, [
    queryThemeEditor.isError,
    queryThemeEditor.error,
    queryThemeEditor.isPending,
    roomMode,
    roomLoaded,
    t,
    themeId,
    query,
    readOnly,
  ]);

  return (
    <ScrollArea w="100%" h="100%" overscrollBehavior="contain">
      <Stack p="md" gap="md">
        {readOnly ? (
          <Alert
            color="gray"
            variant="light"
            icon={<IconEye size={16} />}
            title={t("themeEditor:viewOnly")}
          >
            {t("themeEditor:viewOnlyDescription")}
          </Alert>
        ) : null}

        {projectId ? (
          <Box inert={readOnly || undefined}>
            <AiThemeButton projectId={projectId} localProject={isLocalProject} />
          </Box>
        ) : null}

        <TextInput
          type="search"
          label={t("themeEditor:searchSettings")}
          placeholder={t("themeEditor:searchPlaceholder")}
          leftSection={<IconSearch size={16} aria-hidden />}
          rightSection={
            query ? (
              <CloseButton
                size="sm"
                aria-label={t("themeEditor:clearSearch")}
                onClick={() => setQuery("")}
              />
            ) : null
          }
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          aria-controls="theme-settings"
        />

        <nav aria-label={t("themeEditor:sectionsNav")}>
          <Stack gap={2}>
            {THEME_SECTIONS.map((section) => {
              const Icon = THEME_SECTION_ICONS[section];
              return (
                <NavLink
                  key={section}
                  label={t(`themeEditor:sections.${section}`)}
                  leftSection={<Icon size={16} />}
                  active={activeSection === section}
                  aria-current={activeSection === section ? "true" : undefined}
                  onClick={() => scrollToSection(section)}
                />
              );
            })}
          </Stack>
        </nav>

        <Box id="theme-settings" component="section" aria-label={t("themeEditor:settingsPanel")}>
          {panel}
        </Box>
      </Stack>
    </ScrollArea>
  );
}
