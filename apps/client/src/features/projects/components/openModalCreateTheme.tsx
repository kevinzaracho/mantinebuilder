import { ScrollAreaAutosize } from "@mantine/core";
import { modals } from "@mantine/modals";
import i18n from "i18next";
import { ThemeCreateContent } from "./ThemeCreateContent";

export function openModalCreateTheme(projectId: string, isLocal?: boolean) {
  modals.open({
    modalId: "create-theme",
    title: i18n.t("projects:createTheme"),
    children: <ThemeCreateContent projectId={projectId} isLocal={isLocal} />,
    size: "xl",
    scrollAreaComponent: ScrollAreaAutosize,
  });
}
