/**
 * Command palette (Mod+K): jump to projects, pages and themes, or run an action. Built on
 * `@mantine/spotlight`; the groups come from `palette-actions.tsx` so the rules stay testable.
 */

import { useMemo } from "react";
import { useWindowEvent } from "@mantine/hooks";
import { Spotlight, spotlight } from "@mantine/spotlight";
import { useMantineColorScheme, useComputedColorScheme } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { useQueryProjects } from "@features/start/api/queryProjects";
import { openModalNewProject } from "@features/start/components/openModalNewProject";
import { openModalNewLocalProject } from "@features/start/components/openModalNewLocalProject";
import { openCreateProjectWithAi } from "@features/ai/components/AiCreateProject";
import { openModalCreatePage } from "@features/pages/components/openModalCreatePage";
import { useQueryPages } from "@features/pages/api/queryPages";
import { openModalCreateTheme } from "@features/projects/components/openModalCreateTheme";
import { useQueryThemes } from "@features/projects/api/queryThemes";
import { openModalLogout } from "@features/account/components/openModalLogout";
import { toggleShortcutsSheet } from "@features/shortcuts/ShortcutsSheet";
import { changeLanguage, type SupportedLanguage } from "@lib/i18n";
import { useQueryLocalPages, useQueryLocalProjects, useQueryLocalThemes } from "@lib/storage";
import { buildPaletteGroups, type PaletteGroup } from "./palette-actions";
import { openAiPanel } from "@features/editor/page/editing/run-action";

/** Gathers the palette's data from the caches the app already fills, and builds the groups. */
export function useCommandPaletteGroups(): PaletteGroup[] {
  const { t } = useTranslation(["common", "start", "ai", "pages", "projects", "sidebar", "auth"]);
  const navigate = useNavigate();
  const { projectId, pageId } = useParams<{ projectId: string; pageId: string }>();
  const [searchParams] = useSearchParams();
  const isLocal = searchParams.get("local") === "true";
  const { isAuthenticated, isGuestMode } = useGuestMode();
  const { setColorScheme } = useMantineColorScheme();
  const computedScheme = useComputedColorScheme();

  const remoteProjects = useQueryProjects();
  const localProjects = useQueryLocalProjects();
  const remotePages = useQueryPages({ projectId: !isLocal && projectId ? projectId : "" });
  const localPages = useQueryLocalPages(isLocal && projectId ? projectId : null);
  const remoteThemes = useQueryThemes({ projectId: !isLocal && projectId ? projectId : "" });
  const localThemes = useQueryLocalThemes(isLocal && projectId ? projectId : null);

  const projects = useMemo(
    () => [
      ...(isAuthenticated
        ? (remoteProjects.queryProjects.data ?? []).map((project) => ({
            id: project.id,
            name: project.name,
            isLocal: false,
          }))
        : []),
      ...(localProjects.data ?? []).map((project) => ({
        id: project.id,
        name: project.name,
        isLocal: true,
      })),
    ],
    [isAuthenticated, remoteProjects.queryProjects.data, localProjects.data],
  );

  const projectName = projects.find((project) => project.id === projectId)?.name ?? null;
  const current = useMemo(
    () => (projectId ? { projectId, projectName, isLocal, pageId: pageId ?? null } : null),
    [projectId, projectName, isLocal, pageId],
  );

  return useMemo(
    () =>
      buildPaletteGroups({
        t: (key) => t(key),
        authenticated: isAuthenticated,
        projects,
        current,
        pages: (isLocal ? (localPages.data ?? []) : (remotePages.queryPages.data ?? [])).map(
          (page) => ({ id: page.id, name: page.name }),
        ),
        themes: (isLocal ? (localThemes.data ?? []) : (remoteThemes.queryThemes.data ?? [])).map(
          (theme) => ({ id: theme.id, name: theme.name }),
        ),
        handlers: {
          navigate: (to) => void navigate(to),
          newProject: () => (isGuestMode ? openModalNewLocalProject() : openModalNewProject()),
          createWithAi: () => openCreateProjectWithAi(),
          // Opens the editor's right panel on the AI tab and focuses the composer.
          askAi: () => openAiPanel(),
          newPage: (id, local) => openModalCreatePage(id, local),
          newTheme: (id, local) => openModalCreateTheme(id, local),
          showShortcuts: () => toggleShortcutsSheet(),
          toggleColorScheme: () => setColorScheme(computedScheme === "dark" ? "light" : "dark"),
          setLanguage: (language: SupportedLanguage) =>
            void changeLanguage(language, isAuthenticated),
          signOut: () => openModalLogout(),
        },
      }),
    [
      t,
      isAuthenticated,
      isGuestMode,
      projects,
      current,
      isLocal,
      localPages.data,
      remotePages.queryPages.data,
      localThemes.data,
      remoteThemes.queryThemes.data,
      navigate,
      setColorScheme,
      computedScheme,
    ],
  );
}

const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform);

/**
 * Monaco (the code view and the JSON editors) uses Mod+K as the first key of its chords (Ctrl+K
 * Ctrl+C and so on), so keys pressed inside a Monaco editor belong to Monaco.
 */
function isInsideMonaco(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(".monaco-editor") !== null;
}

export function CommandPalette() {
  const { t } = useTranslation("common");
  const groups = useCommandPaletteGroups();

  // Mod+K works while typing in fields (the palette is the one shortcut every field may use), but
  // it stays out of Monaco. Mantine's own hotkey would fire there too, so it is switched off.
  useWindowEvent("keydown", (event) => {
    const primary = IS_MAC ? event.metaKey : event.ctrlKey;
    if (!primary || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;
    if (isInsideMonaco(event.target)) return;
    event.preventDefault();
    spotlight.open();
  });

  return (
    <Spotlight
      actions={groups}
      shortcut={null}
      highlightQuery
      scrollable
      maxHeight={420}
      nothingFound={t("palette.nothingFound")}
      searchProps={{
        placeholder: t("palette.placeholder"),
        "aria-label": t("palette.label"),
      }}
    />
  );
}
