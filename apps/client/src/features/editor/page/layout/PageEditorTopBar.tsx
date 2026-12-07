/**
 * The top bar of the page editor: where the user is (project, page, and the page switcher), the
 * save state, who is here, and the page's actions (share, preview, export, AI, the page menu). The
 * panel toggles sit at the end.
 */

import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Menu,
  MenuDropdown,
  MenuItem,
  MenuLabel,
  Skeleton,
  Text,
  Tooltip,
} from "@mantine/core";
import {
  IconArrowLeft,
  IconCheck,
  IconChevronDown,
  IconFileCode,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarRightCollapse,
  IconSparkles,
} from "@tabler/icons-react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useQueryPages } from "@features/pages/api/queryPages";
import { useQueryLocalPages } from "@lib/storage";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useAiConversationStore } from "@features/ai/store/ai-conversation-store";
import { CollabHeader } from "@features/collab/components/CollabHeader";
import { ShareButton } from "@features/sharing/components/ShareButton";
import { PageEditorMenu } from "@components/layout/sidebar";
import { openExportDialog, toExportTarget } from "@features/export";
import { shortcutLabel } from "../editing/keyboard-map";
import { openAiPanel } from "../editing/run-action";
import { useEditorLayoutStore } from "./editor-layout-store";
import { PreviewPopoverButton } from "../components/PreviewPopoverButton";

const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform);

export interface PageEditorTopBarProps {
  projectId: string;
  projectName: string;
  projectLoading: boolean;
  pageId: string;
  pageName: string;
  pageLoading: boolean;
  isLocalProject: boolean;
}

export function PageEditorTopBar({
  projectId,
  projectName,
  projectLoading,
  pageId,
  pageName,
  pageLoading,
  isLocalProject,
}: PageEditorTopBarProps) {
  const { t } = useTranslation(["editor", "projects"]);
  const navigate = useNavigate();
  const selectedNodeId = usePageEditorStore((s) => s.selectedNodeId);
  const isDirty = usePageEditorStore((s) => s.isDirty);
  const isSaving = usePageEditorStore((s) => s.isSaving);
  const saveError = usePageEditorStore((s) => s.saveError);
  const leftOpen = useEditorLayoutStore((s) => s.leftOpen);
  const rightOpen = useEditorLayoutStore((s) => s.rightOpen);
  const setLeftOpen = useEditorLayoutStore((s) => s.setLeftOpen);
  const setRightOpen = useEditorLayoutStore((s) => s.setRightOpen);
  const aiOpen = useAiConversationStore((s) => rightOpen && s.panelTab === "ai");

  const remotePages = useQueryPages({ projectId: isLocalProject ? "" : projectId });
  const localPages = useQueryLocalPages(isLocalProject ? projectId : null);
  const pages = isLocalProject ? (localPages.data ?? []) : (remotePages.queryPages.data ?? []);
  const localParam = isLocalProject ? "?local=true" : "";

  const status = saveError
    ? { text: t("editor:layout.saveFailed"), color: "red" }
    : isSaving
      ? { text: t("editor:layout.saving"), color: "yellow" }
      : isDirty
        ? { text: t("editor:unsavedChanges"), color: "yellow" }
        : { text: t("editor:allChangesSaved"), color: "gray" };

  const openExport = () => {
    openExportDialog(
      toExportTarget({
        kind: "page",
        projectId,
        isLocalProject,
        pageId,
      }),
    );
  };

  return (
    <Box
      component="header"
      aria-label={t("editor:layout.topBar")}
      style={{
        height: 48,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "0 8px",
        borderBottom: "1px solid var(--mantine-color-default-border)",
        backgroundColor: "light-dark(var(--mantine-color-white), var(--mantine-color-dark-7))",
      }}
    >
      <Group gap={6} wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
        <Tooltip label={t("editor:backToProject")} withArrow>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={t("editor:backToProject")}
            onClick={() => void navigate(`/project/${projectId}${localParam}`)}
          >
            <IconArrowLeft size={18} aria-hidden />
          </ActionIcon>
        </Tooltip>

        <nav aria-label={t("editor:layout.breadcrumb")} style={{ minWidth: 0, display: "flex" }}>
          <Group gap={4} wrap="nowrap" style={{ minWidth: 0 }}>
            {projectLoading ? (
              <Skeleton height={14} width={90} />
            ) : (
              <Button
                variant="subtle"
                color="gray"
                size="compact-sm"
                maw={200}
                title={projectName}
                onClick={() => void navigate(`/project/${projectId}${localParam}`)}
                styles={{ label: { overflow: "hidden", textOverflow: "ellipsis" } }}
              >
                {projectName}
              </Button>
            )}
            <Text size="sm" c="dimmed" aria-hidden>
              /
            </Text>

            <Menu position="bottom-start" width={240} withinPortal shadow="md">
              <Menu.Target>
                <Button
                  variant="subtle"
                  color="gray"
                  size="compact-sm"
                  maw={260}
                  rightSection={<IconChevronDown size={14} aria-hidden />}
                  aria-label={t("editor:layout.switchPage", { name: pageName })}
                  styles={{ label: { overflow: "hidden", textOverflow: "ellipsis" } }}
                >
                  {pageLoading ? <Skeleton height={12} width={100} /> : pageName}
                </Button>
              </Menu.Target>
              <MenuDropdown>
                <MenuLabel>{t("editor:layout.pagesOfProject")}</MenuLabel>
                {pages.map((page) => (
                  <MenuItem
                    key={page.id}
                    aria-current={page.id === pageId ? "page" : undefined}
                    rightSection={page.id === pageId ? <IconCheck size={14} aria-hidden /> : null}
                    onClick={() =>
                      void navigate(`/project/${projectId}/page/${page.id}${localParam}`)
                    }
                  >
                    {page.name}
                  </MenuItem>
                ))}
              </MenuDropdown>
            </Menu>
          </Group>
        </nav>

        <Badge
          variant="dot"
          color={status.color}
          size="sm"
          component="output"
          aria-live="polite"
          style={{ flexShrink: 0, textTransform: "none", fontWeight: 400 }}
        >
          {status.text}
        </Badge>
      </Group>

      <Group gap={6} wrap="nowrap" style={{ flexShrink: 0 }}>
        <CollabHeader
          location={{ kind: "page", id: pageId }}
          selection={selectedNodeId ? [selectedNodeId] : []}
        />
        <ShareButton projectId={projectId} projectName={projectName} isLocal={isLocalProject} />
        <PreviewPopoverButton pageId={pageId} isLocal={isLocalProject} />

        <Tooltip label={t("editor:layout.export")} withArrow>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={t("editor:layout.export")}
            onClick={openExport}
          >
            <IconFileCode size={18} aria-hidden />
          </ActionIcon>
        </Tooltip>

        <Tooltip
          label={`${t("editor:layout.askAi")} (${shortcutLabel({ mod: true, key: "J" }, MAC)})`}
          withArrow
        >
          <ActionIcon
            variant={aiOpen ? "light" : "subtle"}
            color={aiOpen ? "blue" : "gray"}
            aria-label={t("editor:layout.askAi")}
            aria-pressed={aiOpen}
            onClick={() => openAiPanel()}
          >
            <IconSparkles size={18} aria-hidden />
          </ActionIcon>
        </Tooltip>

        <Divider orientation="vertical" />

        <Tooltip label={t("editor:layout.toggleLeft")} withArrow>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={t("editor:layout.toggleLeft")}
            aria-pressed={leftOpen}
            onClick={() => setLeftOpen(!leftOpen)}
          >
            <IconLayoutSidebarLeftCollapse size={18} aria-hidden />
          </ActionIcon>
        </Tooltip>
        <Tooltip label={t("editor:layout.toggleRight")} withArrow>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={t("editor:layout.toggleRight")}
            aria-pressed={rightOpen}
            onClick={() => setRightOpen(!rightOpen)}
          >
            <IconLayoutSidebarRightCollapse size={18} aria-hidden />
          </ActionIcon>
        </Tooltip>

        <PageEditorMenu
          projectId={projectId}
          pageId={pageId}
          pageName={pageName}
          isLocalProject={isLocalProject}
        />
      </Group>
    </Box>
  );
}
