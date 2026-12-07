import { modals } from "@mantine/modals";
import i18n from "i18next";
import { ModalChangeAvatarContent } from "./ModalChangeAvatarContent";

export function openModalChangeAvatar(onCloseCallback?: () => void) {
  modals.open({
    title: i18n.t("changeAvatarTitle", { ns: "account" }),
    size: "md",
    onClose: onCloseCallback,
    children: <ModalChangeAvatarContent />,
  });
}
