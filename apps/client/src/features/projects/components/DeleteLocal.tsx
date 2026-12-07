import { Alert, Button, Group, MenuItem, Stack, Text, TextInput } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconAlertTriangle, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useMutationDeleteLocalProject } from "@lib/storage";
import { focusOnMount } from "@mantinebuilder/shared/utils";

const MODAL_ID = "delete-local-project-modal";

export function DeleteLocal({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName?: string;
}) {
  const { t } = useTranslation("projects");

  const openModal = () => {
    modals.open({
      modalId: MODAL_ID,
      title: t("deleteProject"),
      size: "md",
      children: (
        <DeleteLocalProjectContent projectId={projectId} projectName={projectName || projectId} />
      ),
    });
  };

  return (
    <MenuItem onClick={openModal} color="red" leftSection={<IconTrash size="1rem" />}>
      {t("delete")}
    </MenuItem>
  );
}

function DeleteLocalProjectContent({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const { t } = useTranslation("projects");
  const navigate = useNavigate();
  const [confirmText, setConfirmText] = useState("");
  const mutation = useMutationDeleteLocalProject();

  const isConfirmValid = confirmText.toLowerCase() === projectName.toLowerCase();

  const handleDelete = async () => {
    if (!isConfirmValid) return;

    modals.updateModal({
      modalId: MODAL_ID,
      withCloseButton: false,
      closeOnClickOutside: false,
      closeOnEscape: false,
    });

    try {
      await mutation.mutateAsync(projectId);

      notifications.show({
        title: t("success"),
        message: t("projectDeleted"),
        color: "green",
      });

      modals.close(MODAL_ID);

      // Navigate back to projects list
      void navigate("/");
    } catch (error) {
      notifications.show({
        title: t("error"),
        message: error instanceof Error ? error.message : t("failedToDelete"),
        color: "red",
      });

      modals.updateModal({
        modalId: MODAL_ID,
        withCloseButton: true,
        closeOnClickOutside: true,
        closeOnEscape: true,
      });
    }
  };

  return (
    <Stack gap="md">
      <Alert icon={<IconAlertTriangle size="1rem" />} color="red" variant="light">
        <Text size="sm">{t("deleteProjectWarning")}</Text>
      </Alert>

      <Text size="sm">{t("typeProjectNameToConfirm", { name: projectName })}</Text>

      <TextInput
        placeholder={projectName}
        value={confirmText}
        onChange={(e) => setConfirmText(e.currentTarget.value)}
        ref={focusOnMount}
      />

      <Group justify="flex-end" gap="sm">
        <Button variant="default" onClick={() => modals.close(MODAL_ID)}>
          {t("cancel")}
        </Button>
        <Button
          color="red"
          disabled={!isConfirmValid}
          loading={mutation.isPending}
          onClick={handleDelete}
          leftSection={<IconTrash size="1rem" />}
        >
          {t("delete")}
        </Button>
      </Group>
    </Stack>
  );
}
