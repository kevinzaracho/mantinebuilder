/**
 * AllThemesModal - Modal to display all themes for a project
 */

import {
  Badge,
  Group,
  Loader,
  Modal,
  Paper,
  ScrollArea,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { IconColorSwatch, IconPinned, IconSearch } from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useQueryThemes } from "@features/projects/api/queryThemes";
import { useQueryProjectDetails } from "@features/projects/api/queryProjectDetails";
import { useQueryLocalCurrentTheme, useQueryLocalThemes } from "@lib/storage";
import { formatRelativeDate } from "@shared/utils";

interface AllThemesModalProps {
  opened: boolean;
  onClose: () => void;
  projectId: string;
  isLocalProject?: boolean;
}

export function AllThemesModal({
  opened,
  onClose,
  projectId,
  isLocalProject,
}: AllThemesModalProps) {
  const { t } = useTranslation(["sidebar", "projects"]);
  const [search, setSearch] = useState("");
  const { queryThemes } = useQueryThemes({ projectId: isLocalProject ? "" : projectId });
  const { queryProjectDetails } = useQueryProjectDetails();
  const localThemes = useQueryLocalThemes(isLocalProject ? projectId : null);
  const localCurrentTheme = useQueryLocalCurrentTheme(isLocalProject ? projectId : null);
  const themesQuery = isLocalProject ? localThemes : queryThemes;

  const currentThemeId = isLocalProject
    ? localCurrentTheme.data?.id
    : queryProjectDetails.data?.currentTheme?.id;
  const themes: { id: string; name: string; updatedAt: string }[] = themesQuery.data ?? [];
  const localParam = isLocalProject ? "?local=true" : "";

  const filteredThemes = themes.filter((theme) =>
    theme.name.toLowerCase().includes(search.toLowerCase()),
  );

  // Sort by updatedAt (most recent first)
  const sortedThemes = [...filteredThemes].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  return (
    <Modal opened={opened} onClose={onClose} title={t("sidebar:allThemes")} size="md" centered>
      <Stack gap="md">
        <TextInput
          placeholder={t("sidebar:searchThemes")}
          leftSection={<IconSearch size="1rem" />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />

        {themesQuery.isPending ? (
          <Group justify="center" py="xl">
            <Loader size="sm" />
          </Group>
        ) : sortedThemes.length === 0 ? (
          <Text c="dimmed" ta="center" py="md">
            {search ? t("sidebar:noThemesFound") : t("projects:noThemesYet")}
          </Text>
        ) : (
          <ScrollArea h={400} offsetScrollbars>
            <Stack gap="xs">
              {sortedThemes.map((theme) => {
                const isActive = currentThemeId === theme.id;
                return (
                  <Paper
                    key={theme.id}
                    component={Link}
                    to={`/project/${projectId}/editor/theme/${theme.id}${localParam}`}
                    onClick={onClose}
                    p="sm"
                    withBorder
                    style={{ textDecoration: "none", cursor: "pointer" }}
                  >
                    <Group justify="space-between">
                      <Group gap="sm">
                        <IconColorSwatch size="1rem" />
                        <Stack gap={0}>
                          <Text size="sm" fw={500}>
                            {theme.name}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {t("projects:updated", {
                              time: formatRelativeDate(theme.updatedAt),
                            })}
                          </Text>
                        </Stack>
                      </Group>
                      {isActive && (
                        <Badge
                          size="xs"
                          variant="light"
                          leftSection={<IconPinned size="0.625rem" />}
                        >
                          {t("projects:activeTheme")}
                        </Badge>
                      )}
                    </Group>
                  </Paper>
                );
              })}
            </Stack>
          </ScrollArea>
        )}

        <Text size="xs" c="dimmed" ta="center">
          {t("sidebar:showingCount", { count: sortedThemes.length, total: themes.length })}
        </Text>
      </Stack>
    </Modal>
  );
}
