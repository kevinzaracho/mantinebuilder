/**
 * ProjectMenu - Menu for project view
 *
 * Contains:
 * - Label: "Project menu"
 * - Rename
 * - Delete
 * - Themes submenu (create + list up to 10 + view all)
 * - Pages submenu (similar, with duplicate + set as home)
 * - About, Language, Other
 */

import {
  ActionIcon,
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
import { notifications } from "@mantine/notifications";
import {
  IconArrowLeft,
  IconColorSwatch,
  IconCopy,
  IconEdit,
  IconFile,
  IconHome,
  IconHomeOff,
  IconHomePlus,
  IconMenu2,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useQueryThemes } from "@features/projects/api/queryThemes";
import { useQueryPages } from "@features/pages/api/queryPages";
import { useQueryProjectDetails } from "@features/projects/api/queryProjectDetails";
import {
  useMutationDuplicatePage,
  useMutationSetHomePage,
} from "@features/pages/api/mutationsPages";
import { useQueryLocalThemes, useQueryLocalPages } from "@lib/storage";
import { AllThemesModal } from "./AllThemesModal";
import { AllPagesModal } from "./AllPagesModal";
import { CommonMenuItems } from "./CommonMenuItems";
import { openModalCreateTheme } from "@features/projects/components/openModalCreateTheme";
import { openModalCreatePage } from "@features/pages/components/openModalCreatePage";
import { openModalRenameTheme } from "@features/projects/components/openModalRenameTheme";
import { openModalDeleteTheme } from "@features/projects/components/openModalDeleteTheme";
import { openModalSetActiveTheme } from "@features/projects/components/openModalSetActiveTheme";
import { openModalRenamePage } from "@features/pages/components/openModalRenamePage";
import { openModalDeletePage } from "@features/pages/components/openModalDeletePage";
import { ExportMenuItem } from "@features/export";

interface ProjectMenuProps {
  projectId: string;
  projectName?: string;
  isLocalProject?: boolean;
  onRename?: () => void;
  onDelete?: () => void;
}

export function ProjectMenu({
  projectId,
  projectName,
  isLocalProject,
  onRename,
  onDelete,
}: ProjectMenuProps) {
  const { t } = useTranslation(["sidebar", "projects", "pages"]);
  const navigate = useNavigate();

  const { queryThemes } = useQueryThemes({ projectId: isLocalProject ? "" : projectId });
  const { queryPages } = useQueryPages({ projectId: isLocalProject ? "" : projectId });
  const { queryProjectDetails } = useQueryProjectDetails();
  const queryLocalThemes = useQueryLocalThemes(isLocalProject ? projectId : null);
  const queryLocalPages = useQueryLocalPages(isLocalProject ? projectId : null);

  const duplicateMutation = useMutationDuplicatePage();
  const setHomeMutation = useMutationSetHomePage();

  const [allThemesOpened, { open: openAllThemes, close: closeAllThemes }] = useDisclosure(false);
  const [allPagesOpened, { open: openAllPages, close: closeAllPages }] = useDisclosure(false);

  const themes = isLocalProject ? (queryLocalThemes.data ?? []) : (queryThemes.data ?? []);
  const pages = isLocalProject ? (queryLocalPages.data ?? []) : (queryPages.data ?? []);
  const currentThemeId = isLocalProject ? undefined : queryProjectDetails.data?.currentTheme?.id;
  const homePageId = isLocalProject ? undefined : queryProjectDetails.data?.homePageId;
  const localParam = isLocalProject ? "?local=true" : "";

  const handleDuplicate = (pageId: string) => {
    duplicateMutation.mutate(
      { pageId, projectId },
      {
        onSuccess: (data) => {
          notifications.show({
            title: t("pages:pageDuplicated"),
            message: t("pages:pageDuplicatedMessage", { name: data.name }),
            color: "green",
          });
          void navigate(`/project/${projectId}/page/${data.id}${localParam}`);
        },
        onError: () => {
          notifications.show({
            title: t("pages:error"),
            message: t("pages:pageDuplicationFailed"),
            color: "red",
          });
        },
      },
    );
  };

  const handleSetHome = (pageId: string, pageName: string) => {
    const isAlreadyHome = homePageId === pageId;
    setHomeMutation.mutate(
      { projectId, pageId: isAlreadyHome ? null : pageId },
      {
        onSuccess: () => {
          notifications.show({
            title: isAlreadyHome ? t("pages:homePageRemoved") : t("pages:homePageSet"),
            message: isAlreadyHome
              ? t("pages:homePageRemovedMessage")
              : t("pages:homePageSetMessage", { name: pageName }),
            color: "green",
          });
        },
        onError: () => {
          notifications.show({
            title: t("pages:error"),
            message: t("pages:homePageFailed"),
            color: "red",
          });
        },
      },
    );
  };

  return (
    <>
      <Menu position="bottom-start" width={220}>
        <MenuTarget>
          <Tooltip label={t("sidebar:openMenu")} openDelay={500}>
            <ActionIcon size="md" variant="subtle" aria-label={t("sidebar:openMenu")}>
              <IconMenu2 size="1.25rem" />
            </ActionIcon>
          </Tooltip>
        </MenuTarget>

        <MenuDropdown>
          <MenuLabel>
            {t("sidebar:projectMenu", { name: projectName ?? t("projects:untitledProject") })}
          </MenuLabel>

          {/* Back to home */}
          <MenuItem component={Link} to="/" leftSection={<IconArrowLeft size="1rem" />}>
            {t("sidebar:goToStartPage")}
          </MenuItem>

          <MenuDivider />

          {/* Rename */}
          {onRename && (
            <MenuItem leftSection={<IconEdit size="1rem" />} onClick={onRename}>
              {t("projects:renameProject")}
            </MenuItem>
          )}

          {/* Delete */}
          {onDelete && (
            <MenuItem leftSection={<IconTrash size="1rem" />} color="red" onClick={onDelete}>
              {t("projects:deleteProject")}
            </MenuItem>
          )}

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
              >
                {t("projects:createTheme")}
              </MenuItem>

              {themes.length > 0 && <MenuDivider />}

              {themes.slice(0, 10).map((theme) => (
                <MenuSub key={theme.id}>
                  <MenuSubTarget>
                    <MenuSubItem
                      leftSection={
                        currentThemeId === theme.id ? (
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
                    >
                      {t("projects:edit")}
                    </MenuItem>
                    <MenuItem
                      disabled={currentThemeId === theme.id}
                      onClick={() => openModalSetActiveTheme(theme.id, theme.name, projectId)}
                    >
                      {t("projects:setAsActive")}
                    </MenuItem>
                    <MenuItem onClick={() => openModalRenameTheme(theme.id, theme.name, projectId)}>
                      {t("projects:renameTheme")}
                    </MenuItem>
                    <MenuItem
                      color="red"
                      onClick={() =>
                        openModalDeleteTheme(
                          theme.id,
                          theme.name,
                          projectId,
                          currentThemeId === theme.id,
                        )
                      }
                    >
                      {t("projects:deleteTheme")}
                    </MenuItem>
                  </MenuSubDropdown>
                </MenuSub>
              ))}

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

              {pages.slice(0, 10).map((page) => {
                const isHome = homePageId === page.id;

                return (
                  <MenuSub key={page.id}>
                    <MenuSubTarget>
                      <MenuSubItem leftSection={isHome ? <IconHome size="0.85rem" /> : undefined}>
                        {page.name}
                      </MenuSubItem>
                    </MenuSubTarget>

                    <MenuSubDropdown>
                      <MenuItem
                        component={Link}
                        to={`/project/${projectId}/page/${page.id}${localParam}`}
                      >
                        {t("pages:open")}
                      </MenuItem>
                      <MenuItem
                        leftSection={<IconCopy size="1rem" />}
                        onClick={() => handleDuplicate(page.id)}
                      >
                        {t("pages:duplicateAndOpen")}
                      </MenuItem>
                      {!isLocalProject && (
                        <MenuItem
                          leftSection={
                            isHome ? <IconHomeOff size="1rem" /> : <IconHomePlus size="1rem" />
                          }
                          onClick={() => handleSetHome(page.id, page.name)}
                        >
                          {isHome ? t("pages:removeAsHome") : t("pages:setAsHome")}
                        </MenuItem>
                      )}
                      <MenuDivider />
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
                );
              })}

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

          <ExportMenuItem kind="project" projectId={projectId} isLocalProject={isLocalProject} />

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
    </>
  );
}
