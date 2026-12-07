import { modals } from "@mantine/modals";
import { DeletePageContent } from "./DeletePageContent";

const MODAL_ID = "delete-page-modal";

export function openModalDeletePage(pageId: string, pageName: string, projectId: string) {
  modals.open({
    modalId: MODAL_ID,
    title: "Delete Page",
    size: "md",
    children: <DeletePageContent pageId={pageId} pageName={pageName} projectId={projectId} />,
  });
}
