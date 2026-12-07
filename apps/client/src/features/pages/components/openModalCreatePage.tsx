import { modals } from "@mantine/modals";
import i18n from "i18next";
import { PageCreateContent } from "./PageCreateContent";

export function openModalCreatePage(projectId: string, isLocal?: boolean) {
  modals.open({
    modalId: "create-page",
    title: i18n.t("pages:createPage"),
    size: "lg",
    children: <PageCreateContent projectId={projectId} isLocal={isLocal} />,
  });
}
