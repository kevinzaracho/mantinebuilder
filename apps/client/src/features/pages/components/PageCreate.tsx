import { ActionIcon, Tooltip } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconPlus } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { PageCreateContent } from "./PageCreateContent";

interface PageCreateProps {
  projectId: string;
}

export function PageCreate({ projectId }: PageCreateProps) {
  const { t } = useTranslation("pages");

  const openModal = () => {
    modals.open({
      modalId: "create-page",
      title: t("createPage"),
      size: "lg",
      children: <PageCreateContent projectId={projectId} />,
    });
  };

  return (
    <Tooltip label={t("createPage")}>
      <ActionIcon
        disabled={!projectId}
        onClick={openModal}
        size="md"
        variant="subtle"
        aria-label={t("createPage")}
      >
        <IconPlus size="1rem" />
      </ActionIcon>
    </Tooltip>
  );
}
