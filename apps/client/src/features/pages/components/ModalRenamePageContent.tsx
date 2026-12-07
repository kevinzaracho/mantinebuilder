import { ActionIcon, Button, Group, Stack, TextInput, Tooltip } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconDice } from "@tabler/icons-react";
import { FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import generate from "@good-ghosting/random-name-generator";
import { useMutationUpdatePage } from "../api/mutationsPages";

const modalId = "rename-page-modal";

export function ModalRenamePageContent({
  pageId,
  currentName,
  projectId,
}: {
  pageId: string;
  currentName: string;
  projectId: string;
}) {
  const { t } = useTranslation("pages");
  const [name, setName] = useState(currentName);
  const updatePageMutation = useMutationUpdatePage();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      notifications.show({
        title: t("error"),
        message: t("pageNameEmpty"),
        color: "red",
      });
      return;
    }

    try {
      await updatePageMutation.mutateAsync({
        pageId,
        name: name.trim(),
        projectId,
      });

      notifications.show({
        title: t("pageRenamed"),
        message: t("pageRenamedMessage", { name: name.trim() }),
        color: "green",
      });

      modals.close(modalId);
    } catch (error) {
      notifications.show({
        title: t("error"),
        message: error instanceof Error ? error.message : t("pageRenameFailed"),
        color: "red",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack>
        <TextInput
          label={t("pageName")}
          placeholder={t("enterPageName")}
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          data-autofocus
          withAsterisk
          rightSection={
            <Tooltip label={t("generateRandomName")}>
              <ActionIcon
                variant="subtle"
                onClick={() => setName(generate({ words: 3 }).dashed)}
                aria-label={t("generateRandomName")}
              >
                <IconDice size="1rem" />
              </ActionIcon>
            </Tooltip>
          }
        />

        <Group justify="flex-end">
          <Button variant="subtle" onClick={() => modals.close(modalId)}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={updatePageMutation.isPending}>
            {t("rename")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
