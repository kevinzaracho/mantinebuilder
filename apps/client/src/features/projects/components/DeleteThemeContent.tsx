import { Alert, Button, Group, Stack, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "@lib/api/api-errors";
import { useMutationDeleteTheme } from "../api/mutationsThemes";

const MODAL_ID = "delete-theme-modal";

export function DeleteThemeContent({
  themeId,
  themeName,
  projectId,
  isActiveTheme,
}: {
  themeId: string;
  themeName: string;
  projectId: string;
  isActiveTheme?: boolean;
}) {
  const { t } = useTranslation("projects");
  const navigate = useNavigate();

  const mutationDeleteTheme = useMutationDeleteTheme();

  const handleDelete = () => {
    mutationDeleteTheme.mutate(
      { themeId, projectId },
      {
        onError: (error) => {
          notifications.show({
            title: t("error"),
            message: getErrorMessage(error),
            color: "red",
          });
        },
        onSuccess: () => {
          modals.close(MODAL_ID);

          notifications.show({
            title: t("themeDeleted"),
            message: t("themeDeletedMessage", { name: themeName }),
            color: "green",
          });

          void navigate(`/project/${projectId}`);
        },
      },
    );
  };

  return (
    <Stack>
      {isActiveTheme ? (
        <Alert
          color="yellow"
          variant="light"
          icon={<IconAlertTriangle size="1rem" />}
          title={t("thisIsActiveTheme")}
        >
          <Text size="sm">{t("deletingActiveThemeWarning")}</Text>
        </Alert>
      ) : null}

      <Text size="sm">{t("areYouSureDeleteTheme", { name: themeName })}</Text>

      <Group justify="end" mt="md">
        <Button
          variant="default"
          onClick={() => modals.close(MODAL_ID)}
          disabled={mutationDeleteTheme.isPending}
        >
          {t("cancel")}
        </Button>
        <Button color="red" loading={mutationDeleteTheme.isPending} onClick={handleDelete}>
          {t("deleteThemeButton")}
        </Button>
      </Group>
    </Stack>
  );
}
