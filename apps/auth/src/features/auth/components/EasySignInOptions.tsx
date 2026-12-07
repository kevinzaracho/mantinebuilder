import { Avatar, Button, Group, Loader, LoadingOverlay, Paper, Stack, Text } from "@mantine/core";
import { IconChevronRight } from "@tabler/icons-react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import type { EasySignInUser } from "@mantinebuilder/shared";
import { useQueryEasdySignIn } from "../hooks/useQueryEasySignIn";

interface EasySignInOptionsProps {
  redirectUrl?: string;
}

export function EasySignInOptions({ redirectUrl }: EasySignInOptionsProps) {
  const { queryEasySignIn } = useQueryEasdySignIn();
  const { t } = useTranslation("auth");

  if (queryEasySignIn.isPending) {
    return (
      <Paper withBorder p={"md"}>
        <Group gap={"xs"} wrap="nowrap">
          <Loader size={"xs"} />

          <Text size="xs">{t("loadingEasySignInOptions")}</Text>
        </Group>
      </Paper>
    );
  }

  if (!queryEasySignIn.data?.easySignInAvailable) {
    return (
      <Paper withBorder p={"md"}>
        <Text size="xs" c="dimmed">
          {t("noEasySignInOptions")}
        </Text>
      </Paper>
    );
  }

  return (
    <Stack pos={"relative"}>
      <LoadingOverlay
        visible={queryEasySignIn.isRefetching}
        overlayProps={{
          backgroundOpacity: 0.75,
          color: "var(--mantine-color-body)",
        }}
      />

      {queryEasySignIn.data.users?.map((user) => {
        return <ButtonUser user={user} key={user.username} redirectUrl={redirectUrl} />;
      })}
    </Stack>
  );
}

interface ButtonUserProps {
  user: EasySignInUser;
  redirectUrl?: string;
}

function ButtonUser({ user, redirectUrl }: ButtonUserProps) {
  const continueUrl = `/auth/continue?username=${encodeURIComponent(user.username)}${redirectUrl ? `&redirect=${encodeURIComponent(redirectUrl)}` : ""}`;

  return (
    <>
      <Button
        variant="default"
        h={"auto"}
        py={"xs"}
        ta={"initial"}
        component={Link}
        to={continueUrl}
        w={"100%"}
        styles={{
          inner: {
            display: "block",
          },
        }}
      >
        <Group
          w={"100%"}
          gap={"xs"}
          display={"grid"}
          align="center"
          style={{ gridTemplateColumns: "auto 1fr auto" }}
        >
          {!user.avatarUrl ? (
            <Avatar variant="gradient" size={32} name={user.username} color="initials" />
          ) : null}

          {user.avatarUrl ? <Avatar variant="gradient" size={32} src={user.avatarUrl} /> : null}

          <Stack gap={0}>
            <Text size="xs" fw={500} truncate>
              {user.username}
            </Text>
          </Stack>

          <Stack>
            <IconChevronRight size={"1rem"} />
          </Stack>
        </Group>
      </Button>
    </>
  );
}
