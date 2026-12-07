/**
 * MainMenu - Menu for the home/start page
 *
 * Contains:
 * - Label: "Home menu"
 * - Projects submenu (list of projects)
 * - About
 * - Language submenu
 * - Other submenu (Terms, Privacy, Licenses)
 */

import {
  ActionIcon,
  Badge,
  Group,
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
  Text,
  Tooltip,
} from "@mantine/core";
import { IconMenu2, IconPlus } from "@tabler/icons-react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { useQueryProjects } from "@features/start/api/queryProjects";
import { useQueryLocalProjects } from "@lib/storage";
import { openModalNewProject } from "@features/start/components/openModalNewProject";
import { openModalNewLocalProject } from "@features/start/components/openModalNewLocalProject";
import { CommonMenuItems } from "./CommonMenuItems";

export function MainMenu() {
  const { t } = useTranslation(["sidebar", "projects"]);
  const { isGuestMode } = useGuestMode();
  const { queryProjects } = useQueryProjects();
  const queryLocalProjects = useQueryLocalProjects();

  const projects = queryProjects.data ?? [];
  const localProjects = queryLocalProjects.data ?? [];

  // Combine cloud and local projects
  type ProjectItem = { id: string; name: string; isLocal: boolean };
  const allProjects: ProjectItem[] = [
    ...projects.map((p) => ({ id: p.id, name: p.name, isLocal: false })),
    ...localProjects.map((p) => ({ id: p.id, name: p.name, isLocal: true })),
  ];

  return (
    <Menu position="bottom-start" width={220}>
      <MenuTarget>
        <Tooltip label={t("sidebar:openMenu")} openDelay={500}>
          <ActionIcon size="md" variant="subtle" aria-label={t("sidebar:openMenu")}>
            <IconMenu2 size="1.25rem" />
          </ActionIcon>
        </Tooltip>
      </MenuTarget>

      <MenuDropdown>
        <MenuLabel>{t("sidebar:homeMenu")}</MenuLabel>

        {/* Projects submenu */}
        <MenuSub>
          <MenuSubTarget>
            <MenuSubItem>{t("projects:projects")}</MenuSubItem>
          </MenuSubTarget>

          <MenuSubDropdown>
            <MenuItem
              onClick={isGuestMode ? openModalNewLocalProject : openModalNewProject}
              leftSection={<IconPlus size="1rem" />}
            >
              {t("projects:createProject")}
            </MenuItem>

            {allProjects.length > 0 && <MenuDivider />}

            {allProjects.slice(0, 10).map((project) => (
              <MenuItem
                key={project.id}
                component={Link}
                to={`/project/${project.id}${project.isLocal ? "?local=true" : ""}`}
              >
                <Group gap="xs" wrap="nowrap">
                  <Text inherit>{project.name}</Text>
                  {project.isLocal && (
                    <Badge size="xs" variant="light" color="orange">
                      Local
                    </Badge>
                  )}
                </Group>
              </MenuItem>
            ))}

            {allProjects.length > 10 && (
              <>
                <MenuDivider />
                <MenuItem component={Link} to="/">
                  {t("sidebar:viewAll")}
                </MenuItem>
              </>
            )}

            {allProjects.length === 0 && (
              <MenuItem disabled>{t("projects:noProjectsYet")}</MenuItem>
            )}
          </MenuSubDropdown>
        </MenuSub>

        <MenuDivider />

        <CommonMenuItems />
      </MenuDropdown>
    </Menu>
  );
}
