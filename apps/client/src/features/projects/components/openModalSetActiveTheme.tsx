import { modals } from "@mantine/modals";
import i18n from "i18next";
import { SetActiveThemeContent } from "./SetActiveThemeContent";

const MODAL_ID = "set-active-theme-modal";

export function openModalSetActiveTheme(themeId: string, themeName: string, projectId: string) {
  modals.open({
    modalId: MODAL_ID,
    title: i18n.t("projects:setAsActive"),
    size: "sm",
    children: (
      <SetActiveThemeContent themeId={themeId} themeName={themeName} projectId={projectId} />
    ),
  });
}
