import { MenuItem } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconPencil } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { ModalRenameThemeContent } from "./ModalRenameThemeContent";

const modalId = "rename-theme-modal";

export function ThemeRename({
  themeId,
  currentName,
  projectId,
}: {
  themeId: string;
  currentName?: string;
  projectId: string;
}) {
  const { t } = useTranslation("projects");

  const openModal = () => {
    modals.open({
      modalId,
      title: t("renameTheme"),
      children: (
        <ModalRenameThemeContent
          themeId={themeId}
          currentName={currentName}
          projectId={projectId}
        />
      ),
    });
  };

  return (
    <MenuItem leftSection={<IconPencil size={"1rem"} />} onClick={openModal}>
      {t("rename")}
    </MenuItem>
  );
}
