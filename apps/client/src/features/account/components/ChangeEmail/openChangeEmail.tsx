import { modals } from "@mantine/modals";
import i18n from "i18next";
import { ChangeEmailContent } from "./ChangeEmailContent";

export function openChangeEmail(onCloseCallback?: () => void) {
  modals.open({
    modalId: "change-email",
    title: i18n.t("changeEmailTitle", { ns: "account" }),
    size: "md",
    onClose: onCloseCallback,
    children: <ChangeEmailContent />,
  });
}
