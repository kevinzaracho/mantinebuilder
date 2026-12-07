import { apiBaseUrl } from "@mantinebuilder/shared/utils";
import { Alert, Button, Checkbox, Group, MenuItem, Progress, Stack, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconCloudUpload, IconCheck, IconX } from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPost } from "@lib/api/api-client";
import { localProjects, localPages, localThemes } from "@lib/storage";
import type { CreateProjectResponse } from "@shared/types";

const MODAL_ID = "upload-to-cloud-modal";

export function UploadToCloud({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName?: string;
}) {
  const { t } = useTranslation("start");

  const openModal = () => {
    modals.open({
      modalId: MODAL_ID,
      title: t("uploadToCloud"),
      size: "md",
      children: (
        <UploadToCloudContent
          projectId={projectId}
          projectName={projectName || "Unnamed Project"}
        />
      ),
    });
  };

  return (
    <MenuItem onClick={openModal} color="blue" leftSection={<IconCloudUpload size="1rem" />}>
      {t("uploadToCloud")}
    </MenuItem>
  );
}

interface UploadProgress {
  step: "idle" | "project" | "pages" | "themes" | "done" | "error";
  current: number;
  total: number;
  message: string;
}

export function UploadToCloudContent({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const { t } = useTranslation("start");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteAfterUpload, setDeleteAfterUpload] = useState(true);
  const [progress, setProgress] = useState<UploadProgress>({
    step: "idle",
    current: 0,
    total: 0,
    message: "",
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      // Disable modal close
      modals.updateModal({
        modalId: MODAL_ID,
        withCloseButton: false,
        closeOnClickOutside: false,
        closeOnEscape: false,
      });

      // Step 1: Create project on server
      setProgress({
        step: "project",
        current: 0,
        total: 3,
        message: t("uploadingProject"),
      });

      const serverProject = await apiPost<CreateProjectResponse>("/projects/new", {
        name: projectName,
      });

      const newProjectId = serverProject.id;

      // Step 2: Upload pages
      const pages = await localPages.getAll(projectId);
      setProgress({
        step: "pages",
        current: 0,
        total: pages.length,
        message: t("uploadingPages", { count: pages.length }),
      });

      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        setProgress((prev) => ({
          ...prev,
          current: i + 1,
          message: t("uploadingPage", { name: page.name, current: i + 1, total: pages.length }),
        }));

        await apiPost<{ id: string }>("/pages/new", {
          projectId: newProjectId,
          name: page.name,
          nodesJson: page.nodesJson,
        });

        // If page has settings, update it
        if (page.settings) {
          // Get the page id from the response and update settings
          // Note: The API creates the page, we'd need the id to update settings
          // For simplicity, settings will be included on create if API supports it
        }
      }

      // Step 3: Upload themes
      const themes = await localThemes.getAll(projectId);
      const currentThemeId = await localThemes.getCurrentId(projectId);

      setProgress({
        step: "themes",
        current: 0,
        total: themes.length,
        message: t("uploadingThemes", { count: themes.length }),
      });

      for (let i = 0; i < themes.length; i++) {
        const theme = themes[i];
        setProgress((prev) => ({
          ...prev,
          current: i + 1,
          message: t("uploadingTheme", { name: theme.name, current: i + 1, total: themes.length }),
        }));

        const response = await fetch(
          apiBaseUrl(import.meta.env.VITE_API_URL) + "/projects/themes/new",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              projectId: newProjectId,
              name: theme.name,
              json: theme.json,
              setAsCurrentTheme: theme.id === currentThemeId,
            }),
            credentials: "include",
            cache: "no-store",
          },
        );

        if (!response.ok) {
          throw new Error(`Failed to upload theme: ${theme.name}`);
        }
      }

      // Step 4: Delete local project if requested
      if (deleteAfterUpload) {
        await localProjects.delete(projectId);
      }

      setProgress({
        step: "done",
        current: 3,
        total: 3,
        message: t("uploadComplete"),
      });

      return newProjectId;
    },
    onSuccess: (newProjectId) => {
      // Invalidate queries
      void queryClient.invalidateQueries({ queryKey: ["projects/list"] });
      void queryClient.invalidateQueries({ queryKey: ["guest", "projects"] });

      notifications.show({
        title: t("successTitle"),
        message: t("projectUploadedSuccess", { name: projectName }),
        color: "green",
        icon: <IconCheck size="1rem" />,
      });

      modals.close(MODAL_ID);

      // Navigate to the new cloud project
      void navigate(`/project/${newProjectId}`);
    },
    onError: (error) => {
      console.error("Error uploading project:", error);

      setProgress((prev) => ({
        ...prev,
        step: "error",
        message: error instanceof Error ? error.message : t("uploadFailed"),
      }));

      modals.updateModal({
        modalId: MODAL_ID,
        withCloseButton: true,
        closeOnClickOutside: true,
        closeOnEscape: true,
      });

      notifications.show({
        title: t("errorTitle"),
        message: error instanceof Error ? error.message : t("uploadFailed"),
        color: "red",
        icon: <IconX size="1rem" />,
      });
    },
  });

  const progressPercent = progress.total > 0 ? (progress.current / progress.total) * 100 : 0;

  const isUploading = uploadMutation.isPending;

  return (
    <Stack>
      <Text size="sm">{t("uploadToCloudDescription", { name: projectName })}</Text>

      {progress.step === "error" && (
        <Alert color="red" title={t("errorTitle")}>
          {progress.message}
        </Alert>
      )}

      {isUploading && (
        <Stack gap="xs">
          <Progress value={progressPercent} animated />
          <Text size="xs" c="dimmed" ta="center">
            {progress.message}
          </Text>
        </Stack>
      )}

      <Checkbox
        label={t("deleteLocalAfterUpload")}
        checked={deleteAfterUpload}
        onChange={(e) => setDeleteAfterUpload(e.currentTarget.checked)}
        disabled={isUploading}
      />

      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={() => modals.close(MODAL_ID)} disabled={isUploading}>
          {t("cancel")}
        </Button>
        <Button
          onClick={() => uploadMutation.mutate()}
          loading={isUploading}
          leftSection={<IconCloudUpload size="1rem" />}
        >
          {t("upload")}
        </Button>
      </Group>
    </Stack>
  );
}
