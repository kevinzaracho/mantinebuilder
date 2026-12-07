/**
 * AllPagesModal - Modal to display all pages for a project
 */

import { Group, Loader, Modal, Paper, ScrollArea, Stack, Text, TextInput } from "@mantine/core";
import { IconFile, IconSearch } from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useQueryPages } from "@features/pages/api/queryPages";
import { useQueryLocalPages } from "@lib/storage";
import { formatRelativeDate } from "@shared/utils";

interface AllPagesModalProps {
  opened: boolean;
  onClose: () => void;
  projectId: string;
  isLocalProject?: boolean;
}

export function AllPagesModal({ opened, onClose, projectId, isLocalProject }: AllPagesModalProps) {
  const { t } = useTranslation(["sidebar", "pages"]);
  const [search, setSearch] = useState("");
  const { queryPages } = useQueryPages({ projectId: isLocalProject ? "" : projectId });
  const localPages = useQueryLocalPages(isLocalProject ? projectId : null);
  const pagesQuery = isLocalProject ? localPages : queryPages;

  const pages: { id: string; name: string; updatedAt: string }[] = pagesQuery.data ?? [];
  const localParam = isLocalProject ? "?local=true" : "";

  const filteredPages = pages.filter((page) =>
    page.name.toLowerCase().includes(search.toLowerCase()),
  );

  // Sort by updatedAt (most recent first)
  const sortedPages = [...filteredPages].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  return (
    <Modal opened={opened} onClose={onClose} title={t("sidebar:allPages")} size="md" centered>
      <Stack gap="md">
        <TextInput
          placeholder={t("sidebar:searchPages")}
          leftSection={<IconSearch size="1rem" />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />

        {pagesQuery.isPending ? (
          <Group justify="center" py="xl">
            <Loader size="sm" />
          </Group>
        ) : sortedPages.length === 0 ? (
          <Text c="dimmed" ta="center" py="md">
            {search ? t("sidebar:noPagesFound") : t("pages:noPagesYet")}
          </Text>
        ) : (
          <ScrollArea h={400} offsetScrollbars>
            <Stack gap="xs">
              {sortedPages.map((page) => (
                <Paper
                  key={page.id}
                  component={Link}
                  to={`/project/${projectId}/page/${page.id}${localParam}`}
                  onClick={onClose}
                  p="sm"
                  withBorder
                  style={{ textDecoration: "none", cursor: "pointer" }}
                >
                  <Group gap="sm">
                    <IconFile size="1rem" />
                    <Stack gap={0}>
                      <Text size="sm" fw={500}>
                        {page.name}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {t("pages:updated", {
                          time: formatRelativeDate(page.updatedAt),
                        })}
                      </Text>
                    </Stack>
                  </Group>
                </Paper>
              ))}
            </Stack>
          </ScrollArea>
        )}

        <Text size="xs" c="dimmed" ta="center">
          {t("sidebar:showingCount", { count: sortedPages.length, total: pages.length })}
        </Text>
      </Stack>
    </Modal>
  );
}
