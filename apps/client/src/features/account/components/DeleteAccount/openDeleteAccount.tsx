import { modals } from "@mantine/modals";
import i18n from "i18next";
import { DeleteAccountContent } from "./DeleteAccountContent";

export function openDeleteAccount(onCloseCallback?: () => void) {
  modals.open({
    modalId: "delete-account",
    title: i18n.t("deleteAccountTitle", { ns: "account" }),
    size: "md",
    onClose: onCloseCallback,
    children: <DeleteAccountContent />,
  });
}
