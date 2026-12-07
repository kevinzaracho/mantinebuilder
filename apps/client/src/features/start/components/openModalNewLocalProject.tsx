import { modals } from "@mantine/modals";
import i18n from "i18next";
import { ModalContentNewLocalProject } from "./ModalContentNewLocalProject";
import { NEW_PROJECT_MODAL_ID } from "./ModalContentNewProject";

export function openModalNewLocalProject() {
  modals.open({
    modalId: NEW_PROJECT_MODAL_ID,
    title: i18n.t("start:createProject"),
    children: <ModalContentNewLocalProject />,
  });
}
