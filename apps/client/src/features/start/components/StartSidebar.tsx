/**
 * The start page's navigation: create buttons and a compact list of every project, cloud first.
 * The full cards with thumbnails live in the main column.
 */

import type { ReactNode } from "react";
import { Badge, Button, Group, NavLink, ScrollArea, Stack, Text } from "@mantine/core";
import { IconDeviceDesktop, IconPlus, IconCloud } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { AiCreateProjectButton } from "@features/ai/components/AiCreateProject";
import { useQueryLocalProjects } from "@lib/storage";
import { useQueryProjects } from "../api/queryProjects";
import { openModalNewProject } from "./openModalNewProject";
import { openModalNewLocalProject } from "./openModalNewLocalProject";

export function StartSidebar() {
  const { t } = useTranslation("start");
  const { isGuestMode, isAuthenticated } = useGuestMode();
  const { queryProjects } = useQueryProjects();
  const localQuery = useQueryLocalProjects();

  const cloudProjects = isAuthenticated ? (queryProjects.data ?? []) : [];
  const localProjects = localQuery.data ?? [];

  return (
    <ScrollArea w="100%" h="100%">
      <Stack p="sm" gap="xs">
        <Button
          onClick={isGuestMode ? openModalNewLocalProject : openModalNewProject}
          fullWidth
          leftSection={<IconPlus size={16} aria-hidden />}
        >
          {t("createProject")}
        </Button>
        <AiCreateProjectButton />

        {cloudProjects.length > 0 && (
          <ProjectLinks
            heading={t("projects")}
            icon={<IconCloud size={14} aria-hidden />}
            items={cloudProjects.map((project) => ({
              id: project.id,
              name: project.name,
              to: `/project/${project.id}`,
              badge: project.role,
            }))}
          />
        )}

        {localProjects.length > 0 && (
          <ProjectLinks
            heading={t("localProjects")}
            icon={<IconDeviceDesktop size={14} aria-hidden />}
            items={localProjects.map((project) => ({
              id: project.id,
              name: project.name,
              to: `/project/${project.id}?local=true`,
              badge: null,
            }))}
          />
        )}

        {cloudProjects.length === 0 && localProjects.length === 0 && (
          <Text size="sm" c="dimmed" px="xs">
            {t("noProjectsYet")}
          </Text>
        )}
      </Stack>
    </ScrollArea>
  );
}

function ProjectLinks({
  heading,
  icon,
  items,
}: {
  heading: string;
  icon: ReactNode;
  items: Array<{ id: string; name: string; to: string; badge: string | null }>;
}) {
  return (
    <Stack
      gap={2}
      component="ul"
      aria-label={heading}
      style={{ listStyle: "none", margin: 0, padding: 0 }}
    >
      <Group gap={6} px="xs" pt="xs" component="li" style={{ listStyle: "none" }}>
        {icon}
        <Text size="xs" fw={700} c="dimmed" tt="uppercase">
          {heading}
        </Text>
      </Group>
      {items.map((item) => (
        <li key={item.id}>
          <NavLink
            component={Link}
            to={item.to}
            label={item.name}
            rightSection={
              item.badge ? (
                <Badge size="xs" variant="light">
                  {item.badge}
                </Badge>
              ) : null
            }
            style={{ borderRadius: "var(--mantine-radius-md)" }}
          />
        </li>
      ))}
    </Stack>
  );
}
