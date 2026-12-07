import {
  ActionIcon,
  Button,
  Group,
  Loader,
  ScrollArea,
  Stack,
  Text,
  ThemeIcon,
  Title,
  Tooltip,
} from "@mantine/core";
import { IconArrowLeft, IconComponents, IconFolderOff } from "@tabler/icons-react";
import { Link, useParams, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { LocalProjectBanner } from "@components/layout/sidebar/LocalProjectBanner";
import { ProjectMembersSection } from "@features/sharing/components/ProjectMembersSection";
import { useQuerySessionUser } from "@components/layout/sidebar/useQuerySessionUser";
import { useQueryProjectDetails } from "../api/queryProjectDetails";
import { Themes } from "./Themes";
import { ThemesLocal } from "./ThemesLocal";
import { PagesSidebar } from "@features/pages/components/PagesSidebar";
import { PagesSidebarLocal } from "@features/pages/components/PagesSidebarLocal";
import { useQueryLocalProject } from "@lib/storage";

export function ProjectSidebar() {
  const { t } = useTranslation("projects");
  const { projectId } = useParams();
  const [searchParams] = useSearchParams();
  const isLocalProject = searchParams.get("local") === "true";
  const { querySessionUser } = useQuerySessionUser();

  // Use local or remote data based on project type
  const { queryProjectDetails } = useQueryProjectDetails();
  const {
    data: localProject,
    isPending: isLocalPending,
    isError: isLocalError,
  } = useQueryLocalProject(isLocalProject ? (projectId ?? null) : null);

  // Determine which data to use
  const isError = isLocalProject
    ? isLocalError || (!isLocalPending && !localProject)
    : queryProjectDetails.isError;

  // Show error state when project not found
  if (isError) {
    return (
      <ScrollArea w="100%" h="100%">
        <Stack p="md" gap="md">
          <Tooltip label={t("backToProjects")}>
            <ActionIcon
              component={Link}
              to="/"
              size="md"
              variant="subtle"
              aria-label={t("backToProjects")}
            >
              <IconArrowLeft size="1rem" />
            </ActionIcon>
          </Tooltip>

          <Stack align="center" gap="md" py="xl">
            <IconFolderOff size={64} stroke={1} color="var(--mantine-color-dimmed)" />
            <Stack align="center" gap="xs">
              <Title order={4}>{t("projectNotFound")}</Title>
              <Text c="dimmed" ta="center" size="sm">
                {t("projectNotFoundMessage")}
              </Text>
            </Stack>
            <Button
              component={Link}
              to="/"
              leftSection={<IconArrowLeft size="1rem" />}
              variant="light"
              size="sm"
            >
              {t("backToProjects")}
            </Button>
          </Stack>
        </Stack>
      </ScrollArea>
    );
  }

  return (
    <ScrollArea w={"100%"} h={"100%"}>
      <Stack p="md" gap="md">
        {/* Loading indicator for remote refetching */}
        {queryProjectDetails.isRefetching && !isLocalProject && (
          <Group justify="center">
            <Loader size="xs" />
          </Group>
        )}

        {/* Signed-in users can upload a local project. Guests get the one local-data notice on the
            start page, so the sidebar stays quiet. */}
        {isLocalProject && projectId && querySessionUser.data && (
          <LocalProjectBanner projectId={projectId} projectName={localProject?.name || ""} />
        )}

        {/* Only show members for remote projects */}
        {!isLocalProject && <ProjectMembersSection />}

        {/* Themes section */}
        {isLocalProject ? <ThemesLocal /> : <Themes />}

        {/* Pages section */}
        {isLocalProject ? <PagesSidebarLocal /> : <PagesSidebar />}

        <Group gap={"xs"}>
          <ThemeIcon variant="transparent" size={"md"}>
            <IconComponents size={"1rem"} />
          </ThemeIcon>

          <Text size="sm" fw={"bold"}>
            {t("components")}
          </Text>
        </Group>
      </Stack>
    </ScrollArea>
  );
}
