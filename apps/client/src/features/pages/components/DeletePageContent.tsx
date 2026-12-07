import { Alert, Button, Group, Stack, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useMutationDeletePage } from "../api/mutationsPages";

const MODAL_ID = "delete-page-modal";

export function DeletePageContent({
  pageId,
  pageName,
  projectId,
}: {
  pageId: string;
  pageName: string;
  projectId: string;
}) {
  const { t } = useTranslation("pages");
  const deletePageMutation = useMutationDeletePage();

  const handleDelete = async () => {
    try {
      await deletePageMutation.mutateAsync({
        pageId,
        projectId,
      });

      notifications.show({
        title: t("pageDeleted"),
        message: t("pageDeletedMessage", { name: pageName }),
        color: "green",
      });

      modals.close(MODAL_ID);
    } catch (error) {
      notifications.show({
        title: t("error"),
        message: error instanceof Error ? error.message : t("pageDeletionFailed"),
        color: "red",
      });
    }
  };

  return (
    <Stack>
      <Alert color="red" variant="light" icon={<IconAlertTriangle size="1rem" />}>
        <Text size="sm">{t("deletePageConfirm", { name: pageName })}</Text>
      </Alert>

      <Group justify="flex-end">
        <Button variant="subtle" onClick={() => modals.close(MODAL_ID)}>
          {t("cancel")}
        </Button>
        <Button color="red" loading={deletePageMutation.isPending} onClick={handleDelete}>
          {t("deletePage")}
        </Button>
      </Group>
    </Stack>
  );
}
