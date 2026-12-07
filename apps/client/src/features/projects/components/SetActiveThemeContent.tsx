import { Button, Group, Stack, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useTranslation } from "react-i18next";
import { useMutationSetCurrentTheme } from "../hooks/useCurrentTheme";

const MODAL_ID = "set-active-theme-modal";

export function SetActiveThemeContent({
  themeId,
  themeName,
  projectId,
}: {
  themeId: string;
  themeName: string;
  projectId: string;
}) {
  const { t } = useTranslation("projects");
  const { mutationSetCurrentTheme } = useMutationSetCurrentTheme();

  const handleSetActive = () => {
    mutationSetCurrentTheme.mutate(
      { projectId, themeId },
      {
        onSuccess: () => {
          modals.close(MODAL_ID);
        },
      },
    );
  };

  return (
    <Stack>
      <Text size="sm">{t("setAsActiveMessage", { name: themeName })}</Text>

      <Group justify="end" mt="md">
        <Button
          variant="default"
          onClick={() => modals.close(MODAL_ID)}
          disabled={mutationSetCurrentTheme.isPending}
        >
          {t("cancel")}
        </Button>
        <Button loading={mutationSetCurrentTheme.isPending} onClick={handleSetActive}>
          {t("setAsActive")}
        </Button>
      </Group>
    </Stack>
  );
}
