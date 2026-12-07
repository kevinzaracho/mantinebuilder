import { ActionIcon, Badge, Group, Stack, Text, Tooltip } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconRefresh, IconX } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PendingInvitationInfo } from "@shared/types/sharing";
import { useMutationResendInvitation, useMutationRevokeInvitation } from "../api/mutationsSharing";
import { sharingErrorKey } from "../utils/errors";
import { RoleBadge } from "./RoleBadge";

interface PendingInvitationsProps {
  projectId: string;
  invitations: PendingInvitationInfo[];
}

/** Open invitations for owners and editors. Resend and revoke only where the server allows it. */
export function PendingInvitations({ projectId, invitations }: PendingInvitationsProps) {
  const { t, i18n } = useTranslation("sharing");
  const resend = useMutationResendInvitation(projectId);
  const revoke = useMutationRevokeInvitation(projectId);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(i18n.language, { day: "numeric", month: "short" });

  return (
    <Stack gap="sm">
      {invitations.map((invitation) => {
        const expired = invitation.status === "expired";
        return (
          <Group key={invitation.id} justify="space-between" wrap="nowrap" gap="sm">
            <Stack gap={0} style={{ minWidth: 0 }}>
              <Group gap="xs" wrap="nowrap">
                <Text size="sm" fw={600} truncate>
                  {invitation.email}
                </Text>
                <RoleBadge role={invitation.role} />
                {expired ? (
                  <Badge size="xs" color="red" variant="light">
                    {t("invitationExpired")}
                  </Badge>
                ) : null}
              </Group>
              <Text size="xs" c="dimmed" truncate>
                {invitation.invitedBy
                  ? t("invitedBy", {
                      name: invitation.invitedBy,
                      date: formatDate(invitation.createdAt),
                    })
                  : t("invitedOn", { date: formatDate(invitation.createdAt) })}
              </Text>
            </Stack>

            {invitation.canManage ? (
              <Group gap="xs" wrap="nowrap">
                <Tooltip label={t("resendInvitation")}>
                  <ActionIcon
                    variant="subtle"
                    aria-label={t("resendInvitationFor", { email: invitation.email })}
                    loading={resend.isPending && resend.variables === invitation.id}
                    onClick={() =>
                      resend.mutate(invitation.id, {
                        onSuccess: () => {
                          notifications.show({ color: "green", message: t("invitationResent") });
                        },
                        onError: (error) => {
                          notifications.show({
                            color: "red",
                            message: t(sharingErrorKey(error)),
                          });
                        },
                      })
                    }
                  >
                    <IconRefresh size="1rem" />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label={t("revokeInvitation")}>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    aria-label={t("revokeInvitationFor", { email: invitation.email })}
                    onClick={() =>
                      revoke.mutate(invitation.id, {
                        onSuccess: () => {
                          notifications.show({ color: "green", message: t("invitationRevoked") });
                        },
                        onError: (error) => {
                          notifications.show({
                            color: "red",
                            message: t(sharingErrorKey(error)),
                          });
                        },
                      })
                    }
                  >
                    <IconX size="1rem" />
                  </ActionIcon>
                </Tooltip>
              </Group>
            ) : null}
          </Group>
        );
      })}
    </Stack>
  );
}
