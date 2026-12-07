import { Badge, Button, Group } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconUserPlus } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useQueryProjectDetails } from "@features/projects/api/queryProjectDetails";
import { useQueryProjectMembers } from "../api/queriesSharing";
import { MemberAvatarStack } from "./MemberAvatarStack";
import { ShareDialog } from "./ShareDialog";

interface ShareButtonProps {
  projectId: string;
  projectName: string;
  isLocal?: boolean;
}

/**
 * Share button for the project header and the page and theme editor headers: member avatars,
 * a "View only" badge for viewers, and the Share dialog.
 */
export function ShareButton({ projectId, projectName, isLocal = false }: ShareButtonProps) {
  const { t } = useTranslation("sharing");
  const [opened, { open, close }] = useDisclosure(false);
  const { queryProjectDetails } = useQueryProjectDetails();
  const { queryMembers } = useQueryProjectMembers({ projectId, enabled: !isLocal });

  const currentRole = isLocal ? undefined : queryProjectDetails.data?.yourRole;
  const members = queryMembers.data?.members ?? [];

  return (
    <>
      <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
        {!isLocal ? <MemberAvatarStack members={members} size={24} max={3} /> : null}

        {!isLocal && currentRole === "viewer" ? (
          <Badge variant="light" color="gray" size="sm">
            {t("viewOnly")}
          </Badge>
        ) : null}

        <Button size="xs" leftSection={<IconUserPlus size="1rem" />} onClick={open}>
          {t("share")}
        </Button>
      </Group>

      <ShareDialog
        opened={opened}
        onClose={close}
        projectId={projectId}
        projectName={projectName}
        currentRole={currentRole}
        isLocal={isLocal}
      />
    </>
  );
}
