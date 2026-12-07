import { MenuItem } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconTrash } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { DeletePageContent } from "./DeletePageContent";

const MODAL_ID = "delete-page-modal";

export function PageDelete({
  pageId,
  pageName,
  projectId,
}: {
  pageId: string;
  pageName: string;
  projectId: string;
}) {
  const { t } = useTranslation("pages");

  const openModal = () => {
    modals.open({
      modalId: MODAL_ID,
      title: t("deletePage"),
      size: "md",
      children: <DeletePageContent pageId={pageId} pageName={pageName} projectId={projectId} />,
    });
  };

  return (
    <MenuItem onClick={openModal} color="red" leftSection={<IconTrash size="1rem" />}>
      {t("delete")}
    </MenuItem>
  );
}
