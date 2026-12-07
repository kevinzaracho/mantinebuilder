import { modals } from "@mantine/modals";
import i18n from "i18next";
import { ChangePasswordContent } from "./ChangePasswordContent";

export function openChangePassword(onCloseCallback?: () => void) {
  modals.open({
    modalId: "change-password",
    title: i18n.t("changePasswordTitle", { ns: "account" }),
    size: "md",
    onClose: onCloseCallback,
    children: <ChangePasswordContent />,
  });
}
