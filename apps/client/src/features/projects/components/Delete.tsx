import { Alert, Button, Group, List, MenuItem, Stack, Text, TextInput } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconAlertTriangle, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "@lib/api/api-errors";
import { useMutationDeleteProject } from "../api/mutationsProjects";

const MODAL_ID = "delete-project-modal";

export function Delete({ projectId, projectName }: { projectId: string; projectName?: string }) {
  const { t } = useTranslation("projects");

  const openModal = () => {
    modals.open({
      modalId: MODAL_ID,
      title: t("deleteProject"),
      size: "md",
      children: <DeleteProjectStep1 projectId={projectId} projectName={projectName || projectId} />,
    });
  };

  return (
    <MenuItem onClick={openModal} color="red" leftSection={<IconTrash size="1rem" />}>
      {t("delete")}
    </MenuItem>
  );
}

function DeleteProjectStep1({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const { t } = useTranslation("projects");

  const goToStep2 = () => {
    modals.updateModal({
      modalId: MODAL_ID,
      children: <DeleteProjectStep2 projectId={projectId} projectName={projectName} />,
    });
  };

  return (
    <Stack>
      <Alert
        color="red"
        variant="light"
        icon={<IconAlertTriangle size="1rem" />}
        title={t("deleteProjectConfirm")}
      >
        <Text size="sm">{t("aboutToDeleteProject", { name: projectName })}</Text>
      </Alert>

      <Text size="sm" fw={500}>
        {t("deleteProjectWarning")}
      </Text>

      <List size="sm" spacing="xs">
        <List.Item>{t("allThemesAssociated")}</List.Item>
        <List.Item>{t("allProjectSettings")}</List.Item>
        <List.Item>{t("allMemberAccess")}</List.Item>
        <List.Item>{t("anyExportedData")}</List.Item>
      </List>

      <Text size="sm" c="dimmed">
        {t("proceedConfirmation")}
      </Text>

      <Group justify="end" mt="md">
        <Button variant="default" onClick={() => modals.close(MODAL_ID)}>
          {t("cancel")}
        </Button>
        <Button color="red" onClick={goToStep2}>
          {t("iUnderstandContinue")}
        </Button>
      </Group>
    </Stack>
  );
}

function DeleteProjectStep2({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const { t } = useTranslation("projects");
  const navigate = useNavigate();
  const [confirmText, setConfirmText] = useState("");

  const isConfirmValid = confirmText.trim().toLowerCase() === projectName.trim().toLowerCase();

  const mutationDeleteProject = useMutationDeleteProject();

  const handleError = (error: Error) => {
    notifications.show({
      title: t("error"),
      message: getErrorMessage(error),
      color: "red",
    });
  };

  const handleSuccess = () => {
    modals.close(MODAL_ID);

    notifications.show({
      title: t("projectDeleted"),
      message: t("projectDeletedMessage", { name: projectName }),
      color: "green",
    });

    void navigate("/");
  };

  const handleDelete = () => {
    if (isConfirmValid) {
      mutationDeleteProject.mutate(
        { projectId },
        {
          onError: handleError,
          onSuccess: handleSuccess,
        },
      );
    }
  };

  return (
    <Stack>
      <Text size="sm">{t("typeToConfirm", { name: projectName })}</Text>

      <TextInput
        placeholder={projectName}
        value={confirmText}
        onChange={(e) => setConfirmText(e.currentTarget.value)}
        data-autofocus
        disabled={mutationDeleteProject.isPending}
      />

      <Group justify="end" mt="md">
        <Button
          variant="default"
          onClick={() => modals.close(MODAL_ID)}
          disabled={mutationDeleteProject.isPending}
        >
          {t("cancel")}
        </Button>
        <Button
          color="red"
          disabled={!isConfirmValid || mutationDeleteProject.isPending}
          loading={mutationDeleteProject.isPending}
          onClick={handleDelete}
        >
          {t("deleteProjectPermanently")}
        </Button>
      </Group>
    </Stack>
  );
}
