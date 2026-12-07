/**
 * "Your projects" on the start page: a card grid of cloud and local projects with live thumbnails,
 * or a teaching empty state, or a retry when the list cannot load.
 */

import { useMemo } from "react";
import {
  Alert,
  Button,
  Card,
  Group,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { IconAlertTriangle, IconFolderPlus, IconLayoutGrid } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { useQueryProjects } from "../api/queryProjects";
import { useQueryLocalProjects } from "@lib/storage";
import { openModalNewProject } from "./openModalNewProject";
import { openModalNewLocalProject } from "./openModalNewLocalProject";
import { ProjectCard, type StartProjectCard } from "./ProjectCard";
import { openCreateProjectWithAi } from "@features/ai/components/AiCreateProject";

/** Newest first, cloud and local projects together. */
export function sortProjectCards(cards: StartProjectCard[]): StartProjectCard[] {
  return [...cards].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export function ProjectsSection() {
  const { t } = useTranslation("start");
  const { isAuthenticated, isGuestMode, isLoading: sessionPending } = useGuestMode();
  const { queryProjects } = useQueryProjects();
  const localQuery = useQueryLocalProjects();

  const cards = useMemo<StartProjectCard[]>(
    () =>
      sortProjectCards([
        ...(isAuthenticated
          ? (queryProjects.data ?? []).map((project) => ({
              isLocal: false as const,
              id: project.id,
              name: project.name,
              updatedAt: project.updatedAt,
              role: project.role,
              memberCount: project.memberCount,
              members: project.members,
            }))
          : []),
        ...(localQuery.data ?? []).map((project) => ({
          isLocal: true as const,
          id: project.id,
          name: project.name,
          updatedAt: project.updatedAt,
        })),
      ]),
    [isAuthenticated, queryProjects.data, localQuery.data],
  );

  // Until the session is known, an empty list would be a lie (a signed-in person is not "new").
  const remoteLoading = isAuthenticated && queryProjects.isPending;
  const loading = sessionPending || remoteLoading || localQuery.isPending;
  const remoteFailed = isAuthenticated && queryProjects.isError;

  return (
    <Stack gap="md" component="section" aria-labelledby="projects-heading">
      <Group justify="space-between" align="baseline">
        <Title order={2} size="h3" id="projects-heading">
          {t("sections.projects")}
        </Title>
        {!loading && cards.length > 0 && (
          <Text size="sm" c="dimmed">
            {t("sections.count", { count: cards.length })}
          </Text>
        )}
      </Group>

      {remoteFailed && (
        <Alert
          color="red"
          variant="light"
          role="alert"
          icon={<IconAlertTriangle size={16} aria-hidden />}
        >
          <Group justify="space-between" wrap="nowrap" gap="md">
            <Text size="sm">{t("sections.loadError")}</Text>
            <Button
              size="xs"
              variant="light"
              color="red"
              onClick={() => void queryProjects.refetch()}
            >
              {t("sections.retry")}
            </Button>
          </Group>
        </Alert>
      )}

      {loading ? (
        <SkeletonCards />
      ) : cards.length === 0 && !remoteFailed ? (
        <EmptyProjects
          isGuest={isGuestMode || !isAuthenticated}
          canUseAi={isAuthenticated && !isGuestMode}
        />
      ) : (
        <SimpleGrid cols={{ base: 1, xs: 2, md: 3, xl: 4 }} spacing="md">
          {cards.map((card) => (
            <ProjectCard
              key={`${card.isLocal ? "local" : "cloud"}-${card.id}`}
              project={card}
              canUpload={isAuthenticated && card.isLocal}
            />
          ))}
        </SimpleGrid>
      )}
    </Stack>
  );
}

function SkeletonCards() {
  return (
    <SimpleGrid
      cols={{ base: 1, xs: 2, md: 3, xl: 4 }}
      spacing="md"
      aria-busy="true"
      aria-live="polite"
    >
      {Array.from({ length: 4 }, (_, index) => (
        <Card key={index} withBorder padding={0} radius="md">
          <Skeleton h={0} pt="62.5%" radius={0} />
          <Stack gap="xs" p="sm">
            <Skeleton h={14} w="60%" />
            <Skeleton h={10} w="35%" />
          </Stack>
        </Card>
      ))}
    </SimpleGrid>
  );
}

function EmptyProjects({ isGuest, canUseAi }: { isGuest: boolean; canUseAi: boolean }) {
  const { t } = useTranslation("start");

  return (
    <Paper withBorder radius="md" p="xl" style={{ borderStyle: "dashed" }}>
      <Stack align="center" gap="md" ta="center">
        <ThemeIcon size={56} radius="xl" variant="light" color="blue" aria-hidden>
          <IconLayoutGrid size={28} />
        </ThemeIcon>
        <Stack gap={4} maw={440}>
          <Title order={3} size="h4">
            {t("empty.title")}
          </Title>
          <Text size="sm" c="dimmed">
            {isGuest ? t("empty.guestText") : t("empty.text")}
          </Text>
        </Stack>
        <Group justify="center" gap="sm">
          <Button
            leftSection={<IconFolderPlus size={16} aria-hidden />}
            onClick={isGuest ? openModalNewLocalProject : openModalNewProject}
          >
            {t("empty.createProject")}
          </Button>
          {canUseAi && (
            <Button variant="light" onClick={() => openCreateProjectWithAi()}>
              {t("empty.createWithAi")}
            </Button>
          )}
          <Button variant="subtle" component="a" href="#templates">
            {t("empty.seeTemplates")}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
