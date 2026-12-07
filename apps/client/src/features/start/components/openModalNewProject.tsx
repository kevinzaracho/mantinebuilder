import { modals } from "@mantine/modals";
import i18n from "i18next";
import { ModalContentNewProject, NEW_PROJECT_MODAL_ID } from "./ModalContentNewProject";

export function openModalNewProject() {
  modals.open({
    modalId: NEW_PROJECT_MODAL_ID,
    title: i18n.t("start:createProject"),
    children: <ModalContentNewProject />,
  });
}
