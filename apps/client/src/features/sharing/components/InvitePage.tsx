import {
  Alert,
  Avatar,
  Button,
  Center,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconAlertTriangle, IconLogout, IconMailOpened } from "@tabler/icons-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { useQuerySessionUser } from "@components/layout/sidebar/useQuerySessionUser";
import { apiPost, ApiClientError } from "@lib/api/api-client";
import type { InvitationPreview } from "@shared/types/sharing";
import { useMutationAcceptInvitation, useMutationDeclineInvitation } from "../api/mutationsSharing";
import { useQueryInvitePreview } from "../api/queriesSharing";
import { sharingErrorKey } from "../utils/errors";
import { invitePath, signInUrl } from "../utils/auth-links";
import { isSameAccount } from "../utils/permissions";
import { RoleBadge } from "./RoleBadge";

/**
 * The page behind an invitation link. Anyone can open it. It shows the invitation, then offers
 * sign-in when signed out, Accept and Decline when the signed-in email matches, and an explanation
 * with a way to switch accounts when it does not.
 */
export function InvitePage() {
  const { t } = useTranslation("sharing");
  const { token = "" } = useParams<{ token: string }>();
  const { queryInvitePreview } = useQueryInvitePreview(token);
  const { querySessionUser } = useQuerySessionUser();

  if (queryInvitePreview.isPending || querySessionUser.isPending) {
    return (
      <PageFrame>
        <Loader />
      </PageFrame>
    );
  }

  if (queryInvitePreview.isError) {
    const notFound =
      queryInvitePreview.error instanceof ApiClientError && queryInvitePreview.error.status === 404;
    return (
      <PageFrame>
        <StatusMessage
          title={notFound ? t("invitePage.notFoundTitle") : t("errors.generic")}
          message={notFound ? t("invitePage.notFoundMessage") : null}
          icon={<IconAlertTriangle size="2rem" />}
        />
      </PageFrame>
    );
  }

  const preview = queryInvitePreview.data;
  const sessionEmail = querySessionUser.data?.email;
  const signedIn = sessionEmail !== undefined;

  return (
    <PageFrame>
      <InvitationDetails preview={preview} />

      {preview.status === "pending" ? (
        !signedIn ? (
          <Stack gap="sm">
            <Text size="sm" c="dimmed" ta="center">
              {t("invitePage.signInToAccept", { email: preview.email })}
            </Text>
            <Button component="a" href={signInUrl(invitePath(token))} fullWidth>
              {t("invitePage.signInOrCreate")}
            </Button>
          </Stack>
        ) : isSameAccount(sessionEmail, preview.email) ? (
          <AcceptOrDecline token={token} projectName={preview.projectName} />
        ) : (
          <WrongAccount token={token} invitedEmail={preview.email} currentEmail={sessionEmail} />
        )
      ) : (
        <StatusMessage
          title={t(`invitePage.${statusCopyKey(preview.status)}Title`)}
          message={t(`invitePage.${statusCopyKey(preview.status)}Message`)}
          icon={<IconAlertTriangle size="2rem" />}
        />
      )}

      <Group justify="center">
        <Button component={Link} to="/" variant="subtle" size="xs">
          {t("invitePage.goHome")}
        </Button>
      </Group>
    </PageFrame>
  );
}

function statusCopyKey(status: Exclude<InvitationPreview["status"], "pending">): string {
  switch (status) {
    case "expired":
      return "expired";
    case "revoked":
      return "revoked";
    case "accepted":
      return "accepted";
  }
}

function InvitationDetails({ preview }: { preview: InvitationPreview }) {
  const { t } = useTranslation("sharing");
  const inviterName = preview.inviter.name;

  return (
    <Stack gap="md" align="center">
      <Avatar
        src={preview.inviter.avatarUrl ?? undefined}
        name={inviterName ?? undefined}
        color="initials"
        size={56}
        radius="xl"
      >
        <IconMailOpened size="1.5rem" />
      </Avatar>

      <Stack gap={4} align="center">
        <Title order={3} ta="center">
          {t("invitePage.title")}
        </Title>
        <Text ta="center" size="sm">
          {inviterName
            ? t("invitePage.invitedYou", { name: inviterName, project: preview.projectName })
            : t("invitePage.invitedYouNoName", { project: preview.projectName })}
        </Text>
        <Group gap="xs">
          <Text size="sm" c="dimmed">
            {t("invitePage.asRole")}
          </Text>
          <RoleBadge role={preview.role} />
        </Group>
      </Stack>
    </Stack>
  );
}

function AcceptOrDecline({ token, projectName }: { token: string; projectName: string }) {
  const { t } = useTranslation("sharing");
  const navigate = useNavigate();
  const acceptInvitation = useMutationAcceptInvitation();
  const declineInvitation = useMutationDeclineInvitation();
  const [declined, setDeclined] = useState(false);

  if (declined) {
    return (
      <StatusMessage
        title={t("invitePage.declinedTitle")}
        message={t("invitePage.declinedMessage")}
      />
    );
  }

  return (
    <Group justify="center" grow>
      <Button
        variant="default"
        loading={declineInvitation.isPending}
        disabled={acceptInvitation.isPending}
        onClick={() =>
          declineInvitation.mutate(
            { kind: "token", token },
            {
              onSuccess: () => setDeclined(true),
              onError: (error) => {
                notifications.show({ color: "red", message: t(sharingErrorKey(error)) });
              },
            },
          )
        }
      >
        {t("invitePage.decline")}
      </Button>
      <Button
        loading={acceptInvitation.isPending}
        disabled={declineInvitation.isPending}
        onClick={() =>
          acceptInvitation.mutate(
            { kind: "token", token },
            {
              onSuccess: (result) => {
                notifications.show({
                  color: "green",
                  message: t("invitePage.joined", { project: projectName }),
                });
                void navigate(`/project/${result.projectId}`);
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
        {t("invitePage.accept")}
      </Button>
    </Group>
  );
}

function WrongAccount({
  token,
  invitedEmail,
  currentEmail,
}: {
  token: string;
  invitedEmail: string;
  currentEmail: string;
}) {
  const { t } = useTranslation("sharing");
  const [switching, setSwitching] = useState(false);

  const switchAccount = async () => {
    setSwitching(true);
    try {
      await apiPost("/auth/logout");
    } catch {
      // Even when logout fails, sending the user to sign in again is the useful next step.
    }
    window.location.href = signInUrl(invitePath(token));
  };

  return (
    <Stack gap="sm">
      <Alert color="yellow" variant="light" title={t("invitePage.wrongAccountTitle")}>
        {t("invitePage.wrongAccountMessage", { invited: invitedEmail, current: currentEmail })}
      </Alert>
      <Button
        variant="default"
        leftSection={<IconLogout size="1rem" />}
        loading={switching}
        onClick={() => void switchAccount()}
      >
        {t("invitePage.switchAccount")}
      </Button>
    </Stack>
  );
}

function StatusMessage({
  title,
  message,
  icon,
}: {
  title: string;
  message?: string | null;
  icon?: ReactNode;
}) {
  return (
    <Stack gap="xs" align="center">
      {icon}
      <Text fw={600} ta="center">
        {title}
      </Text>
      {message ? (
        <Text size="sm" c="dimmed" ta="center">
          {message}
        </Text>
      ) : null}
    </Stack>
  );
}

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <Center mih="100dvh" px="md" py="xl">
      <Paper withBorder shadow="sm" radius="md" p="xl" w="100%" maw={480}>
        <Stack gap="lg">{children}</Stack>
      </Paper>
    </Center>
  );
}
