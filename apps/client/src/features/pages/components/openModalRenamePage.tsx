import { modals } from "@mantine/modals";
import { ModalRenamePageContent } from "./ModalRenamePageContent";

const modalId = "rename-page-modal";

export function openModalRenamePage(pageId: string, currentName: string, projectId: string) {
  modals.open({
    modalId,
    title: "Rename Page",
    children: (
      <ModalRenamePageContent pageId={pageId} currentName={currentName} projectId={projectId} />
    ),
  });
}
