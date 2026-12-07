import { modals } from "@mantine/modals";
import { ModalRenameThemeContent } from "./ModalRenameThemeContent";

const modalId = "rename-theme-modal";

export function openModalRenameTheme(themeId: string, currentName: string, projectId: string) {
  modals.open({
    modalId,
    title: "Rename Theme",
    children: (
      <ModalRenameThemeContent themeId={themeId} currentName={currentName} projectId={projectId} />
    ),
  });
}
