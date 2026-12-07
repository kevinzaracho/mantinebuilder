/**
 * ThemeEditorPage - the theme editor route.
 *
 * Layout: the shell's left panel holds the settings (AI, search, section navigation, controls);
 * the main area holds the workspace tabs (Preview, Palette, Presets, Changes). The page owns the
 * theme state, so both panels read the same context.
 */

import { lazy, Suspense } from "react";
import { useParams, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { canEdit } from "@shared/roles";
import { Shell } from "@components/layout/shell/Shell";
import { ThemeEditorMenu } from "@components/layout/sidebar";
import { useQueryProjectDetails } from "@features/projects/api/queryProjectDetails";
import { useQueryLocalTheme, useQueryLocalProject } from "@lib/storage";
import { SimpleFallback } from "@components/common/loader/SimpleFallback";
import { ShareButton } from "@features/sharing/components/ShareButton";
import { CollabHeader } from "@features/collab/components/CollabHeader";
import { ThemeEditorProvider } from "./context/ThemeEditorProvider";
import { ModalEditJSON } from "./components/ModalEditJSON";
import { useQueryThemeEditor } from "./hooks/useQueryThemeEditor";
import { useThemeEditorWorkspace } from "./hooks/useThemeEditorWorkspace";

const ThemeEditorSidebar = lazy(() =>
  import("./ThemeEditorSidebar").then((m) => ({ default: m.ThemeEditorSidebar })),
);
const ThemeWorkspace = lazy(() =>
  import("./ThemeWorkspace").then((m) => ({ default: m.ThemeWorkspace })),
);

export function ThemeEditorPage() {
  const { t } = useTranslation(["editor", "sidebar", "projects"]);
  const { projectId, themeId } = useParams<{ projectId: string; themeId: string }>();
  const [searchParams] = useSearchParams();
  const isLocalProject = searchParams.get("local") === "true";

  const { queryProjectDetails } = useQueryProjectDetails();
  const { data: localProject } = useQueryLocalProject(
    isLocalProject && projectId ? projectId : null,
  );
  const { data: localTheme, isPending: isLocalThemePending } = useQueryLocalTheme(
    isLocalProject && projectId ? projectId : null,
    isLocalProject && themeId ? themeId : null,
  );

  // For server themes, we need to query the theme editor
  const { queryThemeEditor } = useQueryThemeEditor({
    themeId: isLocalProject ? undefined : themeId,
  });

  // Viewers see the theme read-only. Until the project role is known, treat it as read-only too.
  const readOnly = !isLocalProject && !canEdit(queryProjectDetails.data?.yourRole);
  const workspace = useThemeEditorWorkspace({
    projectId,
    themeId,
    isLocalProject,
    readOnly,
  });

  const projectName = isLocalProject
    ? (localProject?.name ?? t("projects:untitledProject"))
    : (queryProjectDetails.data?.name ?? t("projects:untitledProject"));
  const themeName = isLocalProject ? localTheme?.name : queryThemeEditor.data?.name;
  const isThemeLoading = isLocalProject ? isLocalThemePending : queryThemeEditor.isPending;

  return (
    <ThemeEditorProvider value={workspace.value}>
      <Shell
        sidebar={
          <Suspense fallback={<SimpleFallback />}>
            <ThemeEditorSidebar />
          </Suspense>
        }
        sidebarHeader={{
          title: themeName ?? t("editor:untitledTheme"),
          subtitle: projectName,
          titleLoading: isThemeLoading,
          subtitleLoading: isLocalProject ? !localProject : queryProjectDetails.isPending,
          menu:
            projectId && themeId ? (
              <ThemeEditorMenu
                projectId={projectId}
                themeId={themeId}
                themeName={themeName ?? ""}
                isLocalProject={isLocalProject}
              />
            ) : null,
          actions: (
            <>
              {themeId ? <CollabHeader location={{ kind: "theme", id: themeId }} /> : null}
              {projectId ? (
                <ShareButton
                  projectId={projectId}
                  projectName={projectName}
                  isLocal={isLocalProject}
                />
              ) : null}
            </>
          ),
        }}
      >
        <Suspense fallback={<SimpleFallback />}>
          <ThemeWorkspace />
        </Suspense>
      </Shell>

      <ModalEditJSON
        opened={workspace.jsonModal.opened}
        onClose={workspace.jsonModal.close}
        themeData={workspace.value.themeData}
        mutationUpdateTheme={workspace.value.mutationUpdateTheme}
      />
    </ThemeEditorProvider>
  );
}
