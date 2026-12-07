import { modals } from "@mantine/modals";
import i18n from "i18next";
import { ChangeUsernameContent } from "./ChangeUsernameContent";

export function openChangeUsername(onCloseCallback?: () => void) {
  modals.open({
    modalId: "change-username",
    title: i18n.t("changeUsernameTitle", { ns: "account" }),
    size: "md",
    onClose: onCloseCallback,
    children: <ChangeUsernameContent />,
  });
}
