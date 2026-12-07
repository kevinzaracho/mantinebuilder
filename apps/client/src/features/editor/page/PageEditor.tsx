import {
  Box,
  Center,
  Group,
  Paper,
  Skeleton,
  Stack,
  Text,
  useComputedColorScheme,
} from "@mantine/core";
import { useParams, useSearchParams } from "react-router";
import { useEffect, useCallback, startTransition, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { PageEditorProvider } from "./context/PageEditorProvider";
import { PageEditorProviderLocal } from "./context/PageEditorProviderLocal";
import { usePageEditorContext } from "./context/PageEditorContext";
import { PageEditorCanvas } from "./components/PageEditorCanvas";
import { CanvasErrorBoundary } from "@components/errors/CanvasErrorBoundary";
import { PageEditorSidebar } from "./components/PageEditorSidebar";
import { PageEditorSidebarLocal } from "./components/PageEditorSidebarLocal";
import { PageEditorInspector } from "./components/PageEditorInspector";
import { PreviewModeWrapper } from "./components/PreviewModeWrapper";
import { PagesSidebar } from "@features/pages/components/PagesSidebar";
import { PagesSidebarLocal } from "@features/pages/components/PagesSidebarLocal";
import { AiPanel } from "@features/ai/components/AiPanel";
import { useQueryPageDetails } from "@features/pages/api/queryPageDetails";
import { useQueryProjectDetails } from "@features/projects/api/queryProjectDetails";
import { useQueryLocalPage, useQueryLocalProject } from "@lib/storage";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { usePageRoom } from "@features/collab/use-page-room";
import { useCollabStore } from "@features/collab/collab-store";
import type { PageNode } from "@shared/schemas";
import { EditorFrame } from "./layout/EditorFrame";
import { PageEditorTopBar } from "./layout/PageEditorTopBar";
import { LeftPanel } from "./layout/LeftPanel";
import { RightPanel } from "./layout/RightPanel";

function PageEditorLoading() {
  const scheme = useComputedColorScheme();

  return (
    <Box p="md" bg={scheme === "dark" ? "dark.7" : "gray.0"} h="100dvh">
      <Center h="100%">
        <Paper p="xl" radius="md" w="80%" maw={800} shadow="sm">
          <Stack gap="md">
            <Skeleton height={40} width="60%" radius="sm" />
            <Skeleton height={20} width="80%" radius="sm" />
            <Skeleton height={20} width="70%" radius="sm" />
            <Skeleton height={100} radius="md" mt="md" />
            <Group>
              <Skeleton height={36} width={100} radius="sm" />
              <Skeleton height={36} width={100} radius="sm" />
            </Group>
          </Stack>
        </Paper>
      </Center>
    </Box>
  );
}

function PageEditorError({ message }: { message: string }) {
  const { t } = useTranslation("editor");
  return (
    <Center h="100dvh">
      <Stack align="center" gap="md">
        <Text c="red" fw="bold">
          {t("errorLoadingPage")}
        </Text>
        <Text c="dimmed">{message}</Text>
      </Stack>
    </Center>
  );
}

/** Nodes as the REST API returns them: an array, or (older pages) a single node */
function nodesFromRest(nodesJson: unknown): PageNode[] {
  if (Array.isArray(nodesJson)) return nodesJson as PageNode[];
  if (typeof nodesJson === "object" && nodesJson !== null && "id" in nodesJson) {
    return [nodesJson as PageNode];
  }
  return [];
}

interface PageSource {
  pending: boolean;
  error: Error | null;
  /** The page's name, when the page has loaded */
  name: string | undefined;
}

interface ProjectSource {
  pending: boolean;
  name: string | undefined;
}

/**
 * The page editor of one page: the top bar, the panels and the canvas. The data comes from the
 * remote or the local source (see RemotePageEditor and LocalPageEditor), inside the provider.
 */
function PageEditorShell({
  isLocalProject,
  page,
  project,
  offlineNodes,
}: {
  isLocalProject: boolean;
  page: PageSource;
  project: ProjectSource;
  /** The last saved page, shown read-only while the room is unreachable and not loaded */
  offlineNodes: PageNode[] | null;
}) {
  const { t } = useTranslation(["editor", "projects"]);
  const { pageId, projectId } = useParams<{ pageId: string; projectId: string }>();
  const { readOnly } = usePageEditorContext();

  const setOutlinedNode = usePageEditorStore((s) => s.setOutlinedNode);
  const isPreviewMode = usePageEditorStore((s) => s.isPreviewMode);
  const setPreviewMode = usePageEditorStore((s) => s.setPreviewMode);
  const currentPageName = usePageEditorStore((s) => s.currentPageName);

  // Global click handler to clear outline (outlines come from the layers tree)
  const handleGlobalClick = useCallback(
    (e: MouseEvent) => {
      const target = e.target as HTMLElement;

      // Check if click is on RadioIndicator (outline toggle button)
      const isRadioIndicator = target.closest("[data-outline-toggle]");
      if (isRadioIndicator) return;

      // Check if click is on a canvas node (has data-node-id)
      const isCanvasNode = target.closest("[data-node-id]");
      if (isCanvasNode) return;

      // Check if click is on the iframe canvas (clicks inside iframe
      // are handled by the CanvasRenderer via postMessage)
      if (target.tagName === "IFRAME" && target.title === "Page Canvas") return;

      // Clear outline for any other click
      setOutlinedNode(null);
    },
    [setOutlinedNode],
  );

  useEffect(() => {
    document.addEventListener("click", handleGlobalClick, true);
    return () => {
      document.removeEventListener("click", handleGlobalClick, true);
    };
  }, [handleGlobalClick]);

  const pageName = isLocalProject
    ? currentPageName || page.name || t("editor:untitledPage")
    : (page.name ?? t("editor:untitledPage"));
  const projectName = project.name ?? t("projects:untitledProject");
  const aiTarget = useMemo(
    () => (pageId && projectId ? { projectId, pageId, localProject: isLocalProject } : null),
    [pageId, projectId, isLocalProject],
  );

  // Preview mode - full screen without the editor's panels
  if (isPreviewMode && pageId) {
    return (
      <PreviewModeWrapper
        pageId={pageId}
        isLocalProject={isLocalProject}
        onExit={() => startTransition(() => setPreviewMode(false))}
      />
    );
  }

  if (page.pending) return <PageEditorLoading />;
  if (page.error) {
    return <PageEditorError message={page.error.message || t("unknownError")} />;
  }

  return (
    <EditorFrame
      topBar={
        pageId && projectId ? (
          <PageEditorTopBar
            projectId={projectId}
            projectName={projectName}
            projectLoading={project.pending}
            pageId={pageId}
            pageName={pageName}
            pageLoading={page.pending}
            isLocalProject={isLocalProject}
          />
        ) : null
      }
      leftPanel={
        <LeftPanel
          readOnly={readOnly}
          layers={
            isLocalProject ? (
              <PageEditorSidebarLocal only="layers" />
            ) : (
              <PageEditorSidebar only="layers" />
            )
          }
          pages={isLocalProject ? <PagesSidebarLocal /> : <PagesSidebar />}
          insert={
            isLocalProject ? (
              <PageEditorSidebarLocal only="insert" />
            ) : (
              <PageEditorSidebar only="insert" />
            )
          }
        />
      }
      canvas={
        <CanvasErrorBoundary>
          <PageEditorCanvas offlineNodes={offlineNodes} aiTarget={aiTarget} />
        </CanvasErrorBoundary>
      }
      rightPanel={
        <RightPanel
          readOnly={readOnly}
          pageName={pageName}
          design={<PageEditorInspector />}
          ai={
            aiTarget ? (
              <AiPanel
                projectId={aiTarget.projectId}
                pageId={aiTarget.pageId}
                localProject={isLocalProject}
              />
            ) : null
          }
        />
      }
    />
  );
}

/** The page of a project on the server: REST for the details, the room for the content */
function RemotePageEditor() {
  const { pageId, projectId } = useParams<{ pageId: string; projectId: string }>();
  const { queryPageDetails } = useQueryPageDetails({ pageId: pageId ?? null });
  const { queryProjectDetails } = useQueryProjectDetails();
  const status = useCollabStore((s) => s.status);
  const roomLoaded = usePageEditorStore((s) => s.roomLoaded);
  const syncMode = usePageEditorStore((s) => s.syncMode);

  usePageRoom({
    enabled: true,
    pageId: pageId ?? null,
    projectId: projectId ?? null,
    pageName: queryPageDetails.data?.name,
  });

  // Offline before the room ever delivered the page: show the last saved version, read-only
  const restData = queryPageDetails.data;
  const offlineNodes = useMemo(
    () =>
      syncMode === "room" && status === "offline" && !roomLoaded && restData
        ? nodesFromRest(restData.nodesJson)
        : null,
    [syncMode, status, roomLoaded, restData],
  );

  return (
    <PageEditorShell
      isLocalProject={false}
      page={{
        pending: queryPageDetails.isPending,
        error: queryPageDetails.error,
        name: queryPageDetails.data?.name,
      }}
      project={{
        pending: queryProjectDetails.isPending,
        name: queryProjectDetails.data?.name,
      }}
      offlineNodes={offlineNodes}
    />
  );
}

/** A guest project kept in this browser */
function LocalPageEditor() {
  const { pageId, projectId } = useParams<{ pageId: string; projectId: string }>();
  const localPageQuery = useQueryLocalPage(projectId ?? null, pageId ?? null);
  const { data: localProject } = useQueryLocalProject(projectId ?? null);

  return (
    <PageEditorShell
      isLocalProject
      page={{
        pending: localPageQuery.isPending,
        error: localPageQuery.error,
        name: localPageQuery.data?.name,
      }}
      project={{ pending: false, name: localProject?.name }}
      offlineNodes={null}
    />
  );
}

/**
 * Page editor with the full layout: the provider, the top bar, the layers, pages and insert
 * panels, the canvas and the right panel. Local (guest) projects use the local provider.
 */
export function PageEditorLayout() {
  const [searchParams] = useSearchParams();
  const isLocalProject = searchParams.get("local") === "true";

  if (isLocalProject) {
    return (
      <PageEditorProviderLocal>
        <LocalPageEditor />
      </PageEditorProviderLocal>
    );
  }

  return (
    <PageEditorProvider>
      <RemotePageEditor />
    </PageEditorProvider>
  );
}

export { PageEditorSidebar } from "./components/PageEditorSidebar";
export { PageEditorInspector } from "./components/PageEditorInspector";
