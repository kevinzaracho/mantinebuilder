import {
  Alert,
  Button,
  CopyButton,
  Divider,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconCheck, IconCloudUpload, IconLink, IconAlertCircle } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useQuerySessionUser } from "@components/layout/sidebar/useQuerySessionUser";
import { UploadToCloudContent } from "@features/projects/components/UploadToCloud";
import { useQueryProjectMembers } from "../api/queriesSharing";
import { canSeePendingInvitations, inviteRolesFor } from "../utils/permissions";
import { projectUrl } from "../utils/auth-links";
import { InviteForm } from "./InviteForm";
import { MemberList } from "./MemberList";
import { PendingInvitations } from "./PendingInvitations";

interface ShareDialogProps {
  opened: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
  /** The caller's role in this project (`yourRole` from the project details). */
  currentRole: string | undefined;
  /** Local (guest or IndexedDB) projects cannot be shared until they are uploaded. */
  isLocal?: boolean;
}

/**
 * The Share dialog: invite by email, see who has access, change roles, remove or leave, manage
 * pending invitations and copy the project link. What each role sees follows the server rules.
 */
export function ShareDialog({
  opened,
  onClose,
  projectId,
  projectName,
  currentRole,
  isLocal = false,
}: ShareDialogProps) {
  const { t } = useTranslation("sharing");
  const { querySessionUser } = useQuerySessionUser();
  const { queryMembers } = useQueryProjectMembers({ projectId, enabled: !isLocal });

  const sessionEmail = querySessionUser.data?.email;
  const members = queryMembers.data?.members ?? [];
  const invitations = queryMembers.data?.invitations ?? [];
  const canInvite = inviteRolesFor(currentRole).length > 0;
  const showPending = canSeePendingInvitations(currentRole) && invitations.length > 0;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t("shareTitle", { name: projectName })}
      size="lg"
      overlayProps={{ backgroundOpacity: 0.4 }}
    >
      {isLocal ? (
        <LocalSharingNotice
          projectId={projectId}
          projectName={projectName}
          isSignedIn={querySessionUser.data !== undefined}
        />
      ) : (
        <Stack gap="lg">
          {canInvite ? (
            <Section title={t("inviteTitle")}>
              <InviteForm projectId={projectId} callerRole={currentRole} />
            </Section>
          ) : null}

          <Section title={t("peopleWithAccess")}>
            {queryMembers.isPending ? (
              <Loader size="sm" />
            ) : queryMembers.isError ? (
              <Alert color="red" icon={<IconAlertCircle size="1rem" />}>
                {t("errors.generic")}
              </Alert>
            ) : (
              <MemberList
                projectId={projectId}
                members={members}
                callerRole={currentRole}
                sessionEmail={sessionEmail}
              />
            )}
          </Section>

          {showPending ? (
            <Section title={t("pendingInvitations")}>
              <PendingInvitations projectId={projectId} invitations={invitations} />
            </Section>
          ) : null}

          <Divider />

          <Group justify="flex-end">
            <CopyButton value={projectUrl(projectId)} timeout={2000}>
              {({ copied, copy }) => (
                <Button
                  variant="default"
                  leftSection={copied ? <IconCheck size="1rem" /> : <IconLink size="1rem" />}
                  onClick={copy}
                >
                  {copied ? t("linkCopied") : t("copyLink")}
                </Button>
              )}
            </CopyButton>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap="sm">
      <Text size="sm" fw={600}>
        {title}
      </Text>
      {children}
    </Stack>
  );
}

function LocalSharingNotice({
  projectId,
  projectName,
  isSignedIn,
}: {
  projectId: string;
  projectName: string;
  isSignedIn: boolean;
}) {
  const { t } = useTranslation("sharing");

  const openUpload = () => {
    modals.open({
      modalId: "share-upload-to-cloud",
      title: t("uploadToCloud"),
      size: "md",
      children: <UploadToCloudContent projectId={projectId} projectName={projectName} />,
    });
  };

  return (
    <Stack gap="md">
      <Alert color="orange" variant="light" title={t("localSharingTitle")}>
        {t("localSharingMessage")}
      </Alert>
      {isSignedIn ? (
        <Group>
          <Button leftSection={<IconCloudUpload size="1rem" />} onClick={openUpload}>
            {t("uploadToCloud")}
          </Button>
        </Group>
      ) : (
        <Text size="sm" c="dimmed">
          {t("signInToShare")}
        </Text>
      )}
    </Stack>
  );
}
