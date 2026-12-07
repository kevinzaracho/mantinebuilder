import { Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import i18n from "i18next";
import { LogoutTitle } from "./LogoutTitle";

export function openModalLogout(onCloseCallback?: () => void) {
  const t = (key: string) => i18n.t(key, { ns: "account" });

  modals.openConfirmModal({
    modalId: "logout-confirmation",
    title: t("readyToSignOut"),
    size: "md",
    onCancel: onCloseCallback,
    onClose: onCloseCallback,
    children: (
      <>
        <Text size="sm">{t("signOutMessage")}</Text>
        <Text size="xs" c="dimmed" mt="xs">
          {t("signOutSubMessage")}
        </Text>
      </>
    ),
    labels: { confirm: t("logOut"), cancel: t("staySignedIn") },
    confirmProps: { color: "red", fw: 600 },
    cancelProps: { variant: "subtle" },
    closeOnConfirm: false,
    onConfirm: () => {
      modals.updateModal({
        modalId: "logout-confirmation",
        title: <LogoutTitle />,
        children: <Text size="sm">{t("pleaseWait")}</Text>,
        labels: { confirm: null, cancel: null },
        closeOnConfirm: false,
        withCloseButton: false,
        closeOnClickOutside: false,
        closeOnEscape: false,
        cancelProps: {
          display: "none",
        },
        confirmProps: {
          display: "none",
        },
      });
    },
  });
}
