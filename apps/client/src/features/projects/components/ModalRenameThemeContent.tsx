import { ActionIcon, Button, Group, Stack, TextInput, Tooltip } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconDice } from "@tabler/icons-react";
import { FormEvent, useRef } from "react";
import { useTranslation } from "react-i18next";
import generate from "@good-ghosting/random-name-generator";
import { getErrorMessage } from "@lib/api/api-errors";
import { useMutationRenameTheme } from "../api/mutationsThemes";

const modalId = "rename-theme-modal";

export function ModalRenameThemeContent({
  themeId,
  currentName,
  projectId,
}: {
  themeId: string;
  currentName?: string;
  projectId: string;
}) {
  const { t } = useTranslation("projects");
  const inputRef = useRef<HTMLInputElement>(null);

  const mutationRenameTheme = useMutationRenameTheme();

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
    const formName = formData.get("theme-name");

    if (typeof formName !== "string") {
      notifications.show({
        title: t("error"),
        message: t("pleaseProvideValidThemeName"),
        color: "red",
      });
      return;
    }

    const trimmedName = formName.trim();

    if (!trimmedName) {
      notifications.show({
        title: t("invalidName"),
        message: t("themeNameEmpty"),
        color: "red",
      });
      return;
    }

    if (trimmedName === (currentName ?? "").trim()) {
      modals.close(modalId);
      return;
    }

    handleMutate();
    mutationRenameTheme.mutate(
      { themeId, name: trimmedName, projectId },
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
          name="theme-name"
          label={t("newName")}
          placeholder={t("enterThemeName")}
          defaultValue={currentName ?? ""}
          autoComplete="off"
          data-autofocus
          disabled={mutationRenameTheme.isPending}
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
                disabled={mutationRenameTheme.isPending}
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
            disabled={mutationRenameTheme.isPending}
          >
            {t("cancel")}
          </Button>

          <Button
            type="submit"
            loading={mutationRenameTheme.isPending}
            disabled={mutationRenameTheme.isPending}
          >
            {t("rename")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
