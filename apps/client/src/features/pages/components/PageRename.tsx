import { MenuItem } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconPencil } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { ModalRenamePageContent } from "./ModalRenamePageContent";

const modalId = "rename-page-modal";

export function PageRename({
  pageId,
  currentName,
  projectId,
}: {
  pageId: string;
  currentName: string;
  projectId: string;
}) {
  const { t } = useTranslation("pages");

  const openModal = () => {
    modals.open({
      modalId,
      title: t("renamePage"),
      children: (
        <ModalRenamePageContent pageId={pageId} currentName={currentName} projectId={projectId} />
      ),
    });
  };

  return (
    <MenuItem leftSection={<IconPencil size="1rem" />} onClick={openModal}>
      {t("rename")}
    </MenuItem>
  );
}
