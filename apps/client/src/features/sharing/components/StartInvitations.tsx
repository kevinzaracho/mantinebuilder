import { Badge, Button, Group, Paper, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconMailOpened } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { useMutationAcceptInvitation, useMutationDeclineInvitation } from "../api/mutationsSharing";
import { useQueryMyInvitations } from "../api/queriesSharing";
import { sharingErrorKey } from "../utils/errors";
import { RoleBadge } from "./RoleBadge";

/** True while a mutation that targets this invitation id is in flight. */
function isPendingFor(
  mutation: {
    isPending: boolean;
    variables?: { kind: "token"; token: string } | { kind: "id"; id: string };
  },
  invitationId: string,
): boolean {
  return (
    mutation.isPending &&
    mutation.variables?.kind === "id" &&
    mutation.variables.id === invitationId
  );
}

/** Invitations waiting for the signed-in user, listed above the start page's projects. */
export function StartInvitations() {
  const { t } = useTranslation("sharing");
  const { isAuthenticated } = useGuestMode();
  const { queryMyInvitations } = useQueryMyInvitations({ enabled: isAuthenticated });
  const acceptInvitation = useMutationAcceptInvitation();
  const declineInvitation = useMutationDeclineInvitation();

  const invitations = queryMyInvitations.data ?? [];
  if (!isAuthenticated || invitations.length === 0) {
    return null;
  }

  return (
    <Stack gap="xs">
      <Group gap="xs">
        <IconMailOpened size="1rem" />
        <Text size="sm" fw="bold">
          {t("start.invitationsTitle")}
        </Text>
        <Badge size="xs" variant="filled">
          {invitations.length}
        </Badge>
      </Group>

      {invitations.map((invitation) => {
        const inviterName = invitation.inviter.name ?? t("start.someone");
        const accepting = isPendingFor(acceptInvitation, invitation.id);
        const declining = isPendingFor(declineInvitation, invitation.id);

        return (
          <Paper key={invitation.id} p="sm" shadow="xs">
            <Stack gap="xs">
              <Text size="sm" fw={600} truncate>
                {invitation.projectName}
              </Text>
              <Group gap="xs" wrap="nowrap">
                <RoleBadge role={invitation.role} />
                <Text size="xs" c="dimmed" truncate>
                  {t("start.invitedBy", { name: inviterName })}
                </Text>
              </Group>
              <Group gap="xs" justify="flex-end">
                <Button
                  size="xs"
                  variant="subtle"
                  color="gray"
                  loading={declining}
                  disabled={accepting}
                  onClick={() =>
                    declineInvitation.mutate(
                      { kind: "id", id: invitation.id },
                      {
                        onSuccess: () => {
                          notifications.show({ color: "gray", message: t("start.declined") });
                        },
                        onError: (error) => {
                          notifications.show({ color: "red", message: t(sharingErrorKey(error)) });
                        },
                      },
                    )
                  }
                >
                  {t("start.decline")}
                </Button>
                <Button
                  size="xs"
                  loading={accepting}
                  disabled={declining}
                  onClick={() =>
                    acceptInvitation.mutate(
                      { kind: "id", id: invitation.id },
                      {
                        onSuccess: () => {
                          notifications.show({
                            color: "green",
                            message: t("start.joined", { name: invitation.projectName }),
                          });
                        },
                        onError: (error) => {
                          notifications.show({
                            color: "red",
                            message: t(sharingErrorKey(error, "accept")),
                          });
                        },
                      },
                    )
                  }
                >
                  {t("start.accept")}
                </Button>
              </Group>
            </Stack>
          </Paper>
        );
      })}
    </Stack>
  );
}
