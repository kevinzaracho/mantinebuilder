import { useId } from "react";
import { ActionIcon, Badge, Box, Card, Group, Menu, Stack, Text, Tooltip } from "@mantine/core";
import { IconDotsVertical } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Delete } from "@features/projects/components/Delete";
import { DeleteLocal } from "@features/projects/components/DeleteLocal";
import { Rename } from "@features/projects/components/Rename";
import { RenameLocal } from "@features/projects/components/RenameLocal";
import { UploadToCloud } from "@features/projects/components/UploadToCloud";
import { MemberAvatarStack } from "@features/sharing/components/MemberAvatarStack";
import { RoleBadge } from "@features/sharing/components/RoleBadge";
import type { ProjectListItem } from "@shared/types";
import { formatAbsoluteDate, formatRelativeTime } from "../lib/format";
import { ProjectThumbnail } from "./ProjectThumbnail";
import classes from "./ProjectCard.module.css";

export type StartProjectCard =
  | {
      isLocal: false;
      id: string;
      name: string;
      updatedAt: string;
      role: ProjectListItem["role"];
      memberCount: number;
      members: ProjectListItem["members"];
    }
  | {
      isLocal: true;
      id: string;
      name: string;
      updatedAt: string;
    };

interface ProjectCardProps {
  project: StartProjectCard;
  /** Guests can upload a local project once they sign in. */
  canUpload: boolean;
}

/** A project on the start page: live thumbnail, name, role or local badge, members and actions. */
export function ProjectCard({ project, canUpload }: ProjectCardProps) {
  const { t, i18n } = useTranslation(["start", "sharing", "sidebar"]);
  const titleId = useId();
  const href = project.isLocal ? `/project/${project.id}?local=true` : `/project/${project.id}`;
  const relative = formatRelativeTime(project.updatedAt, i18n.language);
  const absolute = formatAbsoluteDate(project.updatedAt, i18n.language);

  return (
    <Card
      component="article"
      withBorder
      padding={0}
      radius="md"
      className={classes.card}
      aria-labelledby={titleId}
    >
      <Box
        component={Link}
        to={href}
        tabIndex={-1}
        aria-hidden="true"
        className={classes.thumbLink}
      >
        <ProjectThumbnail
          projectId={project.id}
          projectName={project.name}
          isLocal={project.isLocal}
        />
      </Box>

      <Stack gap={6} p="sm">
        <Group justify="space-between" wrap="nowrap" gap="xs" align="flex-start">
          <Tooltip label={project.name} openDelay={500} multiline maw={320}>
            <Text
              id={titleId}
              component={Link}
              to={href}
              fw={600}
              size="sm"
              lineClamp={1}
              className={classes.title}
            >
              {project.name}
            </Text>
          </Tooltip>

          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label={t("start:projectActions", { name: project.name })}
              >
                <IconDotsVertical size={16} aria-hidden />
              </ActionIcon>
            </Menu.Target>

            <Menu.Dropdown>
              {project.isLocal ? (
                <>
                  {canUpload && <UploadToCloud projectId={project.id} projectName={project.name} />}
                  <RenameLocal projectId={project.id} currentName={project.name} />
                  <DeleteLocal projectId={project.id} projectName={project.name} />
                </>
              ) : (
                <>
                  <Rename projectId={project.id} currentName={project.name} />
                  <Delete projectId={project.id} projectName={project.name} />
                </>
              )}
            </Menu.Dropdown>
          </Menu>
        </Group>

        <Group justify="space-between" wrap="nowrap" gap="xs">
          {project.isLocal ? (
            <Badge size="xs" variant="light" color="orange">
              {t("start:localBadge")}
            </Badge>
          ) : (
            <RoleBadge role={project.role} />
          )}

          <Group gap={6} wrap="nowrap">
            {!project.isLocal && (
              <MemberAvatarStack
                members={project.members}
                total={project.memberCount}
                size={22}
                max={3}
              />
            )}
            <Text
              component="time"
              dateTime={project.updatedAt}
              title={absolute}
              size="xs"
              c="dimmed"
            >
              {relative}
            </Text>
          </Group>
        </Group>
      </Stack>
    </Card>
  );
}
