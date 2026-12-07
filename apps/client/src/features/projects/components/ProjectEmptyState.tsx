/**
 * Shown on a project with no home page yet: says what is missing and offers the next step. When
 * the project already has pages (projects from before home pages, or a home page that was
 * removed), each page can become the home page in one click.
 */

import { Button, Group, Paper, Stack, Text, ThemeIcon, Title } from "@mantine/core";
import { IconFilePlus, IconLayoutGrid } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { openModalCreatePage } from "@features/pages/components/openModalCreatePage";
import { useQueryPages } from "@features/pages/api/queryPages";
import { useMutationSetHomePage } from "@features/pages/api/mutationsPages";
import { useQueryLocalPages } from "@lib/storage";
import { notifications } from "@mantine/notifications";
import type { PageSummary } from "@shared/types";

export function ProjectEmptyState({ projectId, isLocal }: { projectId: string; isLocal: boolean }) {
  const { t } = useTranslation(["projects", "pages", "common"]);
  const navigate = useNavigate();
  const { queryPages } = useQueryPages({ projectId: isLocal ? "" : projectId });
  const localPages = useQueryLocalPages(isLocal ? projectId : null);
  const setHome = useMutationSetHomePage();

  const pages: PageSummary[] = isLocal ? (localPages.data ?? []) : (queryPages.data ?? []);

  const setAsHome = (page: PageSummary) => {
    setHome.mutate(
      { projectId, pageId: page.id },
      {
        onSuccess: () => {
          notifications.show({
            title: t("pages:homePageSet"),
            message: t("pages:homePageSetMessage", { name: page.name }),
            color: "green",
          });
        },
        onError: () => {
          notifications.show({
            title: t("common:error"),
            message: t("pages:homePageFailed"),
            color: "red",
          });
        },
      },
    );
  };

  return (
    <Stack align="center" justify="center" gap="md" ta="center" maw={520} mx="auto" py="xl" px="md">
      <ThemeIcon size={56} radius="xl" variant="light" color="blue" aria-hidden>
        <IconLayoutGrid size={28} />
      </ThemeIcon>
      <Stack gap={4}>
        <Title order={2} size="h3">
          {t("emptyHome.title")}
        </Title>
        <Text c="dimmed" size="sm">
          {t("emptyHome.description")}
        </Text>
      </Stack>

      {pages.length > 0 ? (
        <Paper withBorder radius="md" p="md" w="100%">
          <Stack gap="sm">
            <Text size="sm" fw={600} ta="left">
              {t("emptyHome.pickPage")}
            </Text>
            <Stack gap={6} component="ul" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {pages.map((page) => (
                <Group key={page.id} component="li" justify="space-between" wrap="nowrap">
                  <Text size="sm" truncate="end" miw={0}>
                    {page.name}
                  </Text>
                  {isLocal ? (
                    <Button
                      variant="default"
                      size="compact-sm"
                      aria-label={t("emptyHome.openNamed", { name: page.name })}
                      onClick={() =>
                        void navigate(`/project/${projectId}/page/${page.id}?local=true`)
                      }
                    >
                      {t("common:open")}
                    </Button>
                  ) : (
                    <Button
                      variant="default"
                      size="compact-sm"
                      aria-label={t("emptyHome.setAsHomeNamed", { name: page.name })}
                      loading={setHome.isPending && setHome.variables?.pageId === page.id}
                      onClick={() => setAsHome(page)}
                    >
                      {t("pages:setAsHome")}
                    </Button>
                  )}
                </Group>
              ))}
            </Stack>
          </Stack>
        </Paper>
      ) : null}

      <Paper withBorder radius="md" p="md" w="100%">
        <Group justify="center" gap="sm">
          <Button
            leftSection={<IconFilePlus size={16} aria-hidden />}
            onClick={() => openModalCreatePage(projectId, isLocal)}
          >
            {t("emptyHome.newPage")}
          </Button>
        </Group>
      </Paper>
    </Stack>
  );
}
