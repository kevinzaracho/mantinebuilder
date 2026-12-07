import { ActionIcon, ScrollAreaAutosize, Tooltip } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconPlus } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { ThemeCreateContent } from "./ThemeCreateContent";
import { useQueryProjectDetails } from "../api/queryProjectDetails";

export function ThemeCreate() {
  const { t } = useTranslation("projects");
  const { queryProjectDetails } = useQueryProjectDetails();

  const openModal = () => {
    modals.open({
      modalId: "create-theme",
      title: t("createTheme"),
      children: <ThemeCreateContent projectId={queryProjectDetails.data?.projectId ?? ""} />,
      size: "xl",
      scrollAreaComponent: ScrollAreaAutosize,
    });
  };

  return (
    <Tooltip label={t("createTheme")}>
      <ActionIcon
        disabled={!queryProjectDetails.data}
        onClick={openModal}
        size="md"
        variant="subtle"
        aria-label={t("createTheme")}
      >
        <IconPlus size={"1rem"} />
      </ActionIcon>
    </Tooltip>
  );
}
