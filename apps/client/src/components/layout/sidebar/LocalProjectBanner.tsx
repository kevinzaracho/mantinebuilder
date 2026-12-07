import { Alert, Button, Text } from "@mantine/core";
import { IconAlertTriangle, IconCloudUpload } from "@tabler/icons-react";
import { modals } from "@mantine/modals";
import { useTranslation } from "react-i18next";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { UploadToCloudContent } from "@features/projects/components/UploadToCloud";

interface LocalProjectBannerProps {
  projectId: string;
  projectName: string;
}

/**
 * Banner that shows when an authenticated user is viewing a local project.
 * Offers the option to upload the project to the cloud.
 */
export function LocalProjectBanner({ projectId, projectName }: LocalProjectBannerProps) {
  const { isAuthenticated } = useGuestMode();
  const { t } = useTranslation(["sidebar", "start"]);

  // Only show for authenticated users (not guest mode)
  if (!isAuthenticated) {
    return null;
  }

  const openUploadModal = () => {
    modals.open({
      modalId: "upload-to-cloud-modal",
      title: t("start:uploadToCloud"),
      size: "md",
      children: <UploadToCloudContent projectId={projectId} projectName={projectName} />,
    });
  };

  return (
    <Alert
      variant="light"
      color="orange"
      radius="md"
      icon={<IconAlertTriangle size="1rem" />}
      p="xs"
    >
      <Text size="xs" fw={500} mb={4}>
        {t("sidebar:localProjectWarning")}
      </Text>
      <Text size="xs" c="dimmed" mb="xs">
        {t("sidebar:localProjectDescription")}
      </Text>
      <Button
        onClick={openUploadModal}
        size="compact-xs"
        variant="filled"
        color="orange"
        leftSection={<IconCloudUpload size="0.875rem" />}
      >
        {t("sidebar:uploadToCloud")}
      </Button>
    </Alert>
  );
}
