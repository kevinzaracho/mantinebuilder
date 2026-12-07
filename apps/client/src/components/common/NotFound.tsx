import { Button, Center, Stack, Text, Title } from "@mantine/core";
import { IconArrowLeft, IconError404 } from "@tabler/icons-react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";

export function NotFound() {
  const { t } = useTranslation("common");

  return (
    <Center h="100vh">
      <Stack align="center" gap="lg">
        <IconError404 size={120} stroke={1} color="var(--mantine-color-dimmed)" />

        <Stack align="center" gap="xs">
          <Title order={2}>{t("pageNotFound")}</Title>
          <Text c="dimmed" ta="center" maw={400}>
            {t("pageNotFoundMessage")}
          </Text>
        </Stack>

        <Button component={Link} to="/" leftSection={<IconArrowLeft size="1rem" />} variant="light">
          {t("backToHome")}
        </Button>
      </Stack>
    </Center>
  );
}
