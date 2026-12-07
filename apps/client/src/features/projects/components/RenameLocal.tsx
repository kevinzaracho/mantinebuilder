import { Button, Group, MenuItem, Stack, TextInput } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconPencil } from "@tabler/icons-react";
import { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useMutationUpdateLocalProject } from "@lib/storage";
import { focusOnMount } from "@mantinebuilder/shared/utils";

const modalId = "rename-local-project-modal";

export function RenameLocal({
  projectId,
  currentName,
}: {
  projectId: string;
  currentName?: string;
}) {
  const { t } = useTranslation("projects");

  const openModal = () => {
    modals.open({
      modalId,
      title: t("renameProject"),
      children: <ModalRenameLocalProjectContent projectId={projectId} currentName={currentName} />,
    });
  };

  return (
    <MenuItem leftSection={<IconPencil size={"1rem"} />} onClick={openModal}>
      {t("rename")}
    </MenuItem>
  );
}

function ModalRenameLocalProjectContent({
  projectId,
  currentName,
}: {
  projectId: string;
  currentName?: string;
}) {
  const { t } = useTranslation("projects");
  const mutation = useMutationUpdateLocalProject();

  const handleSubmit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const formData = new FormData(ev.currentTarget);
    const name = formData.get("name") as string;

    if (!name.trim()) return;

    modals.updateModal({
      modalId,
      withCloseButton: false,
      closeOnClickOutside: false,
      closeOnEscape: false,
    });

    try {
      await mutation.mutateAsync({ id: projectId, data: { name: name.trim() } });

      notifications.show({
        title: t("success"),
        message: t("projectRenamed"),
        color: "green",
      });

      modals.close(modalId);
    } catch (error) {
      notifications.show({
        title: t("error"),
        message: error instanceof Error ? error.message : t("failedToRename"),
        color: "red",
      });

      modals.updateModal({
        modalId,
        withCloseButton: true,
        closeOnClickOutside: true,
        closeOnEscape: true,
      });
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <TextInput
          name="name"
          label={t("projectName")}
          placeholder={t("enterProjectName")}
          defaultValue={currentName}
          required
          ref={focusOnMount}
        />

        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={() => modals.close(modalId)}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {t("rename")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
