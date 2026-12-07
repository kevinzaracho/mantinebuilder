import { ActionIcon, Button, Group, MenuItem, Stack, TextInput, Tooltip } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconDice, IconPencil } from "@tabler/icons-react";
import { FormEvent, useRef } from "react";
import { useTranslation } from "react-i18next";
import generate from "@good-ghosting/random-name-generator";
import { getErrorMessage } from "@lib/api/api-errors";
import { useMutationRenameProject } from "../api/mutationsProjects";

const modalId = "rename-project-modal";

export function Rename({ projectId, currentName }: { projectId: string; currentName?: string }) {
  const { t } = useTranslation("projects");

  const openModal = () => {
    modals.open({
      modalId,
      title: t("renameProject"),
      children: <ModalRenameProjectContent projectId={projectId} currentName={currentName} />,
    });
  };

  return (
    <MenuItem leftSection={<IconPencil size={"1rem"} />} onClick={openModal}>
      {t("rename")}
    </MenuItem>
  );
}

function ModalRenameProjectContent({
  projectId,
  currentName,
}: {
  projectId: string;
  currentName?: string;
}) {
  const { t } = useTranslation("projects");
  const inputRef = useRef<HTMLInputElement>(null);

  const mutationRenameProject = useMutationRenameProject();

  const handleMutate = () => {
    modals.updateModal({
      modalId,
      withCloseButton: false,
      closeOnClickOutside: false,
      closeOnEscape: false,
    });
  };

  const handleError = (error: Error) => {
    modals.updateModal({
      modalId,
      withCloseButton: true,
      closeOnClickOutside: true,
      closeOnEscape: true,
    });

    notifications.show({
      title: t("error"),
      message: getErrorMessage(error),
      color: "red",
    });
  };

  const handleSuccess = () => {
    modals.close(modalId);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const formName = formData.get("project-name");

    if (typeof formName !== "string") {
      notifications.show({
        title: t("error"),
        message: t("pleaseProvideValidProjectName"),
        color: "red",
      });
      return;
    }

    const trimmedName = formName.trim();

    if (!trimmedName) {
      notifications.show({
        title: t("invalidName"),
        message: t("projectNameEmpty"),
        color: "red",
      });
      return;
    }

    if (trimmedName === (currentName ?? "").trim()) {
      modals.close(modalId);
      return;
    }

    handleMutate();
    mutationRenameProject.mutate(
      { projectId, name: trimmedName },
      {
        onError: handleError,
        onSuccess: handleSuccess,
      },
    );
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack>
        <TextInput
          ref={inputRef}
          name="project-name"
          label={t("newName")}
          placeholder={t("enterProjectName")}
          defaultValue={currentName ?? ""}
          autoComplete="off"
          data-autofocus
          disabled={mutationRenameProject.isPending}
          withAsterisk
          rightSection={
            <Tooltip label={t("generateRandomName")}>
              <ActionIcon
                variant="subtle"
                onClick={() => {
                  if (inputRef.current) {
                    inputRef.current.value = generate({ words: 3 }).dashed;
                  }
                }}
                disabled={mutationRenameProject.isPending}
                aria-label={t("generateRandomName")}
              >
                <IconDice size="1rem" />
              </ActionIcon>
            </Tooltip>
          }
        />

        <Group justify="end">
          <Button
            variant="default"
            onClick={() => modals.close(modalId)}
            disabled={mutationRenameProject.isPending}
          >
            {t("cancel")}
          </Button>

          <Button
            type="submit"
            loading={mutationRenameProject.isPending}
            disabled={mutationRenameProject.isPending}
          >
            {t("rename")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
