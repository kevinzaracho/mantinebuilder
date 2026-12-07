/**
 * ThemeEditorMenu - Menu for theme editor view
 *
 * Contains:
 * - Label: "Theme menu - [theme name]"
 * - Save
 * - History
 * - More submenu (Edit as JSON, Set as active, Rename, Delete)
 * - Collapse all / Expand all
 * - Themes submenu
 * - Pages submenu
 * - About, Language, Other
 *
 * This component uses useThemeEditorMenuActions to get state and actions
 * from the Zustand store, allowing it to work independently of ThemeEditorContext.
 */

import {
  ActionIcon,
  Indicator,
  Menu,
  MenuDivider,
  MenuDropdown,
  MenuItem,
  MenuLabel,
  MenuSub,
  MenuSubDropdown,
  MenuSubItem,
  MenuSubTarget,
  MenuTarget,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowLeft,
  IconColorSwatch,
  IconDeviceFloppy,
  IconDotsVertical,
  IconEdit,
  IconFile,
  IconHistory,
  IconMenu2,
  IconPinned,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useQueryThemes } from "@features/projects/api/queryThemes";
import { useQueryPages } from "@features/pages/api/queryPages";
import { useQueryProjectDetails } from "@features/projects/api/queryProjectDetails";
import { useQueryLocalThemes, useQueryLocalPages } from "@lib/storage";
import { getRolePermissions } from "@shared/roles";
import { AllThemesModal } from "./AllThemesModal";
import { AllPagesModal } from "./AllPagesModal";
import { CommonMenuItems } from "./CommonMenuItems";
import { useThemeEditorMenuActions } from "./useThemeEditorMenuActions";
import { openModalRenameTheme } from "@features/projects/components/openModalRenameTheme";
import { openModalDeleteTheme } from "@features/projects/components/openModalDeleteTheme";
import { openModalSetActiveTheme } from "@features/projects/components/openModalSetActiveTheme";
import { openModalCreateTheme } from "@features/projects/components/openModalCreateTheme";
import { openModalRenamePage } from "@features/pages/components/openModalRenamePage";
import { openModalCreatePage } from "@features/pages/components/openModalCreatePage";
import { openModalDeletePage } from "@features/pages/components/openModalDeletePage";
import { ExportHotkey, ExportMenuItem } from "@features/export";

interface ThemeEditorMenuProps {
  projectId: string;
  themeId: string;
  themeName: string;
  isLocalProject?: boolean;
}

export function ThemeEditorMenu({
  projectId,
  themeId,
  themeName,
  isLocalProject,
}: ThemeEditorMenuProps) {
  const { t } = useTranslation(["sidebar", "projects", "pages", "editor"]);

  // Get state and actions from the hook (reads from Zustand store)
  const {
    isDirty,
    isSaving,
    saveError,
    isActiveTheme,
    canUndo,
    canRedo,
    saveTheme,
    undo,
    redo,
    setAsActive,
    handleRename,
    handleDelete,
    openHistory,
    historyDrawerElement,
  } = useThemeEditorMenuActions({ projectId, themeId, themeName, isLocalProject });

  const { queryThemes } = useQueryThemes({ projectId: isLocalProject ? "" : projectId });
  const { queryPages } = useQueryPages({ projectId: isLocalProject ? "" : projectId });
  const { queryProjectDetails } = useQueryProjectDetails();
  const queryLocalThemes = useQueryLocalThemes(isLocalProject ? projectId : null);
  const queryLocalPages = useQueryLocalPages(isLocalProject ? projectId : null);

  const [allThemesOpened, { open: openAllThemes, close: closeAllThemes }] = useDisclosure(false);
  const [allPagesOpened, { open: openAllPages, close: closeAllPages }] = useDisclosure(false);

  const themes = isLocalProject ? (queryLocalThemes.data ?? []) : (queryThemes.data ?? []);
  const pages = isLocalProject ? (queryLocalPages.data ?? []) : (queryPages.data ?? []);
  const currentThemeId = isLocalProject ? undefined : queryProjectDetails.data?.currentTheme?.id;
  const localParam = isLocalProject ? "?local=true" : "";

  // Viewers only read: the menu offers what the caller's role may do. Local projects are the
  // person's own, so every action is theirs.
  const permissions = getRolePermissions(queryProjectDetails.data?.yourRole);
  const canEditTheme = isLocalProject || permissions.canEdit;
  const canDeleteThemes = isLocalProject || permissions.canDeleteTheme;
  const canChangeCurrent = isLocalProject || permissions.canChangeCurrentTheme;

  return (
    <>
      <Menu position="bottom-start" width={220}>
        <MenuTarget>
          <Tooltip label={t("sidebar:openMenu")} openDelay={500}>
            <Indicator
              size={8}
              color={saveError ? "red" : isSaving ? "yellow" : isDirty ? "yellow" : "transparent"}
              processing={isSaving}
              disabled={!isDirty && !isSaving && !saveError}
            >
              <ActionIcon size="md" variant="subtle" aria-label={t("sidebar:openMenu")}>
                <IconMenu2 size="1.25rem" />
              </ActionIcon>
            </Indicator>
          </Tooltip>
        </MenuTarget>

        <MenuDropdown>
          <MenuLabel>{t("sidebar:themeMenu", { name: themeName })}</MenuLabel>

          {/* Back to project */}
          <MenuItem
            component={Link}
            to={`/project/${projectId}${localParam}`}
            leftSection={<IconArrowLeft size="1rem" />}
          >
            {t("projects:backToProject")}
          </MenuItem>

          <MenuDivider />

          {/* Save */}
          <MenuItem
            leftSection={<IconDeviceFloppy size="1rem" />}
            onClick={saveTheme}
            disabled={!isDirty || isSaving || isLocalProject || !canEditTheme}
            rightSection={isDirty ? "•" : undefined}
          >
            {t("editor:saveChanges")}
          </MenuItem>

          {/* Undo */}
          <MenuItem
            leftSection={<IconArrowBackUp size="1rem" />}
            onClick={undo}
            disabled={!canUndo}
          >
            {t("editor:undo")}
          </MenuItem>

          {/* Redo */}
          <MenuItem
            leftSection={<IconArrowForwardUp size="1rem" />}
            onClick={redo}
            disabled={!canRedo}
          >
            {t("editor:redo")}
          </MenuItem>

          {/* History */}
          <MenuItem
            leftSection={<IconHistory size="1rem" />}
            onClick={openHistory}
            disabled={isLocalProject}
          >
            {t("editor:history")}
          </MenuItem>

          {/* More submenu */}
          <MenuSub>
            <MenuSubTarget>
              <MenuSubItem leftSection={<IconDotsVertical size="1rem" />}>
                {t("sidebar:more")}
              </MenuSubItem>
            </MenuSubTarget>

            <MenuSubDropdown>
              <MenuItem
                leftSection={<IconPinned size="1rem" />}
                onClick={setAsActive}
                disabled={isActiveTheme || isLocalProject || !canChangeCurrent}
              >
                {t("projects:setAsActive")}
              </MenuItem>

              <MenuItem
                leftSection={<IconEdit size="1rem" />}
                onClick={handleRename}
                disabled={!canEditTheme}
              >
                {t("projects:renameTheme")}
              </MenuItem>

              <MenuItem
                leftSection={<IconTrash size="1rem" />}
                color="red"
                onClick={handleDelete}
                disabled={!canDeleteThemes}
              >
                {t("projects:deleteTheme")}
              </MenuItem>
            </MenuSubDropdown>
          </MenuSub>

          <MenuDivider />

          {/* Themes submenu */}
          <MenuSub>
            <MenuSubTarget>
              <MenuSubItem leftSection={<IconColorSwatch size="1rem" />}>
                {t("projects:themes")}
              </MenuSubItem>
            </MenuSubTarget>

            <MenuSubDropdown>
              <MenuItem
                leftSection={<IconPlus size="1rem" />}
                onClick={() => openModalCreateTheme(projectId, isLocalProject)}
                disabled={!canEditTheme}
              >
                {t("projects:createTheme")}
              </MenuItem>

              {themes.length > 0 && <MenuDivider />}

              {themes.slice(0, 10).map((theme) => {
                const isCurrentlyEditing = theme.id === themeId;
                const isActive = currentThemeId === theme.id;
                return (
                  <MenuSub key={theme.id}>
                    <MenuSubTarget>
                      <MenuSubItem
                        leftSection={
                          isCurrentlyEditing || isActive ? (
                            <ThemeIcon variant="filled" size="0.5rem" radius="100%" />
                          ) : undefined
                        }
                      >
                        {theme.name}
                      </MenuSubItem>
                    </MenuSubTarget>

                    <MenuSubDropdown>
                      <MenuItem
                        component={Link}
                        to={`/project/${projectId}/editor/theme/${theme.id}${localParam}`}
                        disabled={isCurrentlyEditing}
                      >
                        {t("projects:edit")}
                      </MenuItem>
                      <MenuItem
                        disabled={isActive || !canChangeCurrent}
                        onClick={() => openModalSetActiveTheme(theme.id, theme.name, projectId)}
                      >
                        {t("projects:setAsActive")}
                      </MenuItem>
                      <MenuItem
                        disabled={!canEditTheme}
                        onClick={() => openModalRenameTheme(theme.id, theme.name, projectId)}
                      >
                        {t("projects:renameTheme")}
                      </MenuItem>
                      <MenuItem
                        color="red"
                        disabled={!canDeleteThemes}
                        onClick={() =>
                          openModalDeleteTheme(theme.id, theme.name, projectId, isActive)
                        }
                      >
                        {t("projects:deleteTheme")}
                      </MenuItem>
                    </MenuSubDropdown>
                  </MenuSub>
                );
              })}

              {themes.length > 10 && (
                <>
                  <MenuDivider />
                  <MenuItem onClick={openAllThemes}>
                    {t("sidebar:viewAll")} ({themes.length})
                  </MenuItem>
                </>
              )}

              {themes.length === 0 && <MenuItem disabled>{t("projects:noThemesYet")}</MenuItem>}
            </MenuSubDropdown>
          </MenuSub>

          {/* Pages submenu */}
          <MenuSub>
            <MenuSubTarget>
              <MenuSubItem leftSection={<IconFile size="1rem" />}>{t("pages:pages")}</MenuSubItem>
            </MenuSubTarget>

            <MenuSubDropdown>
              <MenuItem
                leftSection={<IconPlus size="1rem" />}
                onClick={() => openModalCreatePage(projectId, isLocalProject)}
              >
                {t("pages:createPage")}
              </MenuItem>

              {pages.length > 0 && <MenuDivider />}

              {pages.slice(0, 10).map((page) => (
                <MenuSub key={page.id}>
                  <MenuSubTarget>
                    <MenuSubItem>{page.name}</MenuSubItem>
                  </MenuSubTarget>

                  <MenuSubDropdown>
                    <MenuItem
                      component={Link}
                      to={`/project/${projectId}/page/${page.id}${localParam}`}
                    >
                      {t("pages:open")}
                    </MenuItem>
                    <MenuItem onClick={() => openModalRenamePage(page.id, page.name, projectId)}>
                      {t("pages:renamePage")}
                    </MenuItem>
                    <MenuItem
                      color="red"
                      onClick={() => openModalDeletePage(page.id, page.name, projectId)}
                    >
                      {t("pages:deletePage")}
                    </MenuItem>
                  </MenuSubDropdown>
                </MenuSub>
              ))}

              {pages.length > 10 && (
                <>
                  <MenuDivider />
                  <MenuItem onClick={openAllPages}>
                    {t("sidebar:viewAll")} ({pages.length})
                  </MenuItem>
                </>
              )}

              {pages.length === 0 && <MenuItem disabled>{t("pages:noPagesYet")}</MenuItem>}
            </MenuSubDropdown>
          </MenuSub>

          <ExportMenuItem
            kind="theme"
            projectId={projectId}
            themeId={themeId}
            isLocalProject={isLocalProject}
          />

          <MenuDivider />

          <CommonMenuItems />
        </MenuDropdown>
      </Menu>

      {/* All Themes Modal */}
      <AllThemesModal
        opened={allThemesOpened}
        onClose={closeAllThemes}
        projectId={projectId}
        isLocalProject={isLocalProject}
      />

      {/* All Pages Modal */}
      <AllPagesModal
        opened={allPagesOpened}
        onClose={closeAllPages}
        projectId={projectId}
        isLocalProject={isLocalProject}
      />

      {/* History Drawer */}
      {historyDrawerElement}

      <ExportHotkey
        kind="theme"
        projectId={projectId}
        themeId={themeId}
        isLocalProject={isLocalProject}
      />
    </>
  );
}
