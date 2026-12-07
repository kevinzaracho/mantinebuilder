import { Divider, Group, Paper, Skeleton, Stack, Text } from "@mantine/core";
import { IconDeviceDesktop, IconDeviceMobile, IconKey } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { EasySignInCard } from "./EasySignInCard";
import { SessionCard } from "./SessionCard";
import { useQueryDevices } from "./useQueryDevices";

export function ManageEasyLogin() {
  const { t } = useTranslation("account");
  const { queryDevices } = useQueryDevices();

  if (queryDevices.isPending) {
    return (
      <Stack>
        {[0, 1].map((skeletonKey) => (
          <Paper key={skeletonKey} withBorder p="md" radius="md">
            <Stack gap="sm">
              <Group justify="space-between" align="flex-start">
                <Group gap="md">
                  <Skeleton height={48} width={48} radius="md" />

                  <Stack gap={8} w="100px">
                    <Skeleton height={14} radius="sm" />

                    <Skeleton height={12} radius="sm" />
                  </Stack>
                </Group>

                <Skeleton height={28} width={28} radius="xl" />
              </Group>

              <Divider my="xs" />

              <Skeleton height={12} radius="sm" />
            </Stack>
          </Paper>
        ))}
      </Stack>
    );
  }

  if (queryDevices.isError) {
    return (
      <Paper withBorder p="md" radius="md">
        <Text c="red.6" fw={600}>
          {t("devicesLoadError")}
        </Text>
      </Paper>
    );
  }

  const { sessions, easySignIns } = queryDevices.data ?? { sessions: [], easySignIns: [] };
  const hasNoDevices = sessions.length === 0 && easySignIns.length === 0;

  if (hasNoDevices) {
    return (
      <Paper withBorder p="lg" radius="md">
        <Stack gap="xs" align="center">
          <IconDeviceDesktop size={28} stroke={1.4} />

          <Text fw={600}>{t("noDevicesFound")}</Text>

          <Text size="sm" ta="center">
            {t("noDevicesFoundMessage")}
          </Text>
        </Stack>
      </Paper>
    );
  }

  return (
    <Stack gap="xl">
      {/* Active Sessions */}
      <Stack gap="sm">
        <Divider
          label={
            <Group gap="xs">
              <IconDeviceMobile size={16} />
              <Text size="sm" fw={500}>
                {t("activeSessions")}
              </Text>
            </Group>
          }
          labelPosition="left"
        />

        {sessions.length === 0 ? (
          <Paper withBorder p="md" radius="md">
            <Text size="sm" c="dimmed" ta="center">
              {t("noActiveSessions")}
            </Text>
          </Paper>
        ) : (
          <Stack gap="sm">
            {sessions.map((session) => (
              <SessionCard key={session.id} session={session} />
            ))}
          </Stack>
        )}
      </Stack>

      {/* Trusted Devices (Easy Sign-In) */}
      <Stack gap="sm">
        <Divider
          label={
            <Group gap="xs">
              <IconKey size={16} />
              <Text size="sm" fw={500}>
                {t("trustedDevices")}
              </Text>
            </Group>
          }
          labelPosition="left"
        />

        <Text size="xs" c="dimmed">
          {t("trustedDevicesDescription")}
        </Text>

        {easySignIns.length === 0 ? (
          <Paper withBorder p="md" radius="md">
            <Text size="sm" c="dimmed" ta="center">
              {t("noTrustedDevices")}
            </Text>
          </Paper>
        ) : (
          <Stack gap="sm">
            {easySignIns.map((easySignIn) => (
              <EasySignInCard key={easySignIn.id} easySignIn={easySignIn} />
            ))}
          </Stack>
        )}
      </Stack>
    </Stack>
  );
}
