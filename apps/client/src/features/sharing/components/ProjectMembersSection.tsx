import { Button, Group, Loader, Stack, Text, ThemeIcon } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconUsers } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { useQueryProjectDetails } from "@features/projects/api/queryProjectDetails";
import { useQueryProjectMembers } from "../api/queriesSharing";
import { MemberAvatarStack } from "./MemberAvatarStack";
import { ShareDialog } from "./ShareDialog";

/**
 * Members section of the project sidebar: avatars of everyone with access, and a button that
 * opens the Share dialog.
 */
export function ProjectMembersSection() {
  const { t } = useTranslation(["sharing", "projects"]);
  const { projectId = "" } = useParams<{ projectId: string }>();
  const [opened, { open, close }] = useDisclosure(false);
  const { queryProjectDetails } = useQueryProjectDetails();
  const { queryMembers } = useQueryProjectMembers({ projectId });

  const members = queryMembers.data?.members ?? [];

  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Group gap="xs">
          <ThemeIcon variant="transparent" size="md">
            <IconUsers size="1rem" />
          </ThemeIcon>
          <Text size="sm" fw="bold">
            {t("projects:members")}
          </Text>
        </Group>

        <Button variant="subtle" size="compact-xs" onClick={open}>
          {t("manageAccess")}
        </Button>
      </Group>

      {queryMembers.isPending ? (
        <Group justify="center">
          <Loader size="xs" />
        </Group>
      ) : members.length > 1 ? (
        <Group justify="center">
          <MemberAvatarStack members={members} size={32} max={8} />
        </Group>
      ) : (
        <Text size="sm" c="dimmed">
          {t("projects:workingSolo")}
        </Text>
      )}

      <ShareDialog
        opened={opened}
        onClose={close}
        projectId={projectId}
        projectName={queryProjectDetails.data?.name ?? ""}
        currentRole={queryProjectDetails.data?.yourRole}
      />
    </Stack>
  );
}
