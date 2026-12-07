import { MenuItem } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconTrash } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { DeleteThemeContent } from "./DeleteThemeContent";

const MODAL_ID = "delete-theme-modal";

export function ThemeDelete({
  themeId,
  themeName,
  projectId,
  isActiveTheme,
}: {
  themeId: string;
  themeName?: string;
  projectId: string;
  isActiveTheme?: boolean;
}) {
  const { t } = useTranslation("projects");

  const openModal = () => {
    modals.open({
      modalId: MODAL_ID,
      title: t("deleteTheme"),
      size: "md",
      children: (
        <DeleteThemeContent
          themeId={themeId}
          themeName={themeName || themeId}
          projectId={projectId}
          isActiveTheme={isActiveTheme}
        />
      ),
    });
  };

  return (
    <MenuItem onClick={openModal} color="red" leftSection={<IconTrash size="1rem" />}>
      {t("delete")}
    </MenuItem>
  );
}
