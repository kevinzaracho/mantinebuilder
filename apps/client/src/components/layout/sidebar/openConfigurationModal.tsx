import { modals } from "@mantine/modals";
import i18n from "i18next";
import { ConfigurationModalContent } from "./ConfigurationModal";

const MODAL_ID = "configuration-modal";

export function openConfigurationModal() {
  modals.open({
    modalId: MODAL_ID,
    title: i18n.t("sidebar:configuration"),
    size: "xl",
    centered: true,
    children: (
      <ConfigurationModalContent
        onClose={() => modals.close(MODAL_ID)}
        onOpen={() => openConfigurationModal()}
      />
    ),
  });
}
