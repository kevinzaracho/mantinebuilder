import { modals } from "@mantine/modals";
import { DeleteThemeContent } from "./DeleteThemeContent";

const MODAL_ID = "delete-theme-modal";

export function openModalDeleteTheme(
  themeId: string,
  themeName: string,
  projectId: string,
  isActiveTheme?: boolean,
) {
  modals.open({
    modalId: MODAL_ID,
    title: "Delete Theme",
    size: "md",
    children: (
      <DeleteThemeContent
        themeId={themeId}
        themeName={themeName}
        projectId={projectId}
        isActiveTheme={isActiveTheme}
      />
    ),
  });
}
