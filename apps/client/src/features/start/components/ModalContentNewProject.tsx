import { ActionIcon, Button, Group, Stack, TextInput, Tooltip } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconDice } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import generate from "@good-ghosting/random-name-generator";
import { ApiClientError } from "@lib/api/api-client";
import { createStarterProject, editorPathFor } from "../api/create-starter-project";

/** One id for both dialogs (cloud and local): the form closes and locks the dialog by this id. */
export const NEW_PROJECT_MODAL_ID = "new-project";

interface ModalContentNewProjectProps {
  /** Guests get the same starter project in this browser. */
  isLocal?: boolean;
}

/** Asks for a name, then creates the project with its default theme and home page and opens it. */
export function ModalContentNewProject({ isLocal = false }: ModalContentNewProjectProps) {
  const { t } = useTranslation(["start", "pages", "projects"]);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isCreating, setIsCreating] = useState(false);

  const handleGenerateName = () => {
    if (inputRef.current) {
      inputRef.current.value = generate({ words: 3 }).dashed;
    }
  };

  const handleSubmit = async (name: string) => {
    setIsCreating(true);
    modals.updateModal({
      modalId: NEW_PROJECT_MODAL_ID,
      withCloseButton: false,
      closeOnClickOutside: false,
      closeOnEscape: false,
    });

    try {
      const result = await createStarterProject({
        name,
        themeName: t("start:defaultThemeName"),
        pageName: t("start:homePageName"),
        isLocal,
      });

      modals.close(NEW_PROJECT_MODAL_ID);
      notifications.show({
        title: t("start:successTitle"),
        message: t("start:projectCreatedSuccess", { name }),
        color: "green",
      });
      void navigate(editorPathFor(result));
    } catch (error) {
      setIsCreating(false);
      modals.updateModal({
        modalId: NEW_PROJECT_MODAL_ID,
        withCloseButton: true,
        closeOnClickOutside: true,
        closeOnEscape: true,
      });
      notifications.show({
        title: t("start:errorTitle"),
        message: error instanceof ApiClientError ? error.message : t("start:failedToCreateProject"),
        color: "red",
      });
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const value = new FormData(event.currentTarget).get("name");
        const name = typeof value === "string" ? value.trim() : "";
        if (name.length === 0 || isCreating) return;
        void handleSubmit(name);
      }}
    >
      <Stack>
        <TextInput
          ref={inputRef}
          disabled={isCreating}
          name="name"
          data-autofocus
          label={t("start:name")}
          placeholder={t("start:enterProjectName")}
          description={t("start:canChangeNameLater")}
          required
          withAsterisk
          rightSection={
            <Tooltip label={t("start:generateRandomName")}>
              <ActionIcon
                variant="subtle"
                aria-label={t("start:generateRandomName")}
                onClick={handleGenerateName}
                disabled={isCreating}
              >
                <IconDice size="1rem" aria-hidden />
              </ActionIcon>
            </Tooltip>
          }
        />

        <Group justify="end">
          <Button type="submit" disabled={isCreating} loading={isCreating}>
            {t("start:create")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
