/**
 * Preview Popover Button
 *
 * ActionIcon that opens a popover with preview options:
 * - Preview Inline (fullscreen in editor)
 * - Create new shareable preview
 * - List of existing previews with actions
 */

import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Indicator,
  Paper,
  Popover,
  Skeleton,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconEye,
  IconExternalLink,
  IconLink,
  IconPlayerPlay,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { notifications } from "@mantine/notifications";
import {
  useQueryPreviewsByPage,
  useMutationDeletePreview,
  useMutationCreatePreview,
  getPreviewUrl,
} from "@features/pages/api";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { formatRelativeDate } from "@shared/utils";

interface PreviewPopoverButtonProps {
  pageId: string;
  /** Shareable links live on the server; a guest page only previews in place. */
  isLocal?: boolean;
}

function isExpired(expiresAt: string | null): boolean {
  if (!expiresAt) return false;
  return new Date(expiresAt) < new Date();
}

export function PreviewPopoverButton({ pageId, isLocal = false }: PreviewPopoverButtonProps) {
  const { t } = useTranslation("editor");
  const [opened, { toggle, close }] = useDisclosure(false);
  const setPreviewMode = usePageEditorStore((s) => s.setPreviewMode);

  const { data: previews, isLoading, error } = useQueryPreviewsByPage(isLocal ? null : pageId);
  const deleteMutation = useMutationDeletePreview();
  const createMutation = useMutationCreatePreview();

  const previewCount = previews?.items?.length ?? 0;

  const handlePreviewInline = () => {
    setPreviewMode(true);
    close();
  };

  const handleOpenPreview = (previewId: string) => {
    const url = getPreviewUrl(previewId);
    window.open(url, "_blank");
  };

  const handleCopyLink = async (previewId: string) => {
    const url = getPreviewUrl(previewId);
    await navigator.clipboard.writeText(url);
    notifications.show({
      title: t("linkCopied", "Link copied!"),
      message: t("previewLinkCopied", "Preview link copied to clipboard"),
      color: "green",
    });
  };

  const handleDelete = async (previewId: string) => {
    try {
      await deleteMutation.mutateAsync({ previewId });
      notifications.show({
        title: t("previewDeleted", "Preview deleted"),
        message: t("previewDeletedMessage", "The preview has been deleted"),
        color: "green",
      });
    } catch (err) {
      notifications.show({
        title: t("error", "Error"),
        message: err instanceof Error ? err.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const handleCreateNew = async () => {
    try {
      const result = await createMutation.mutateAsync({ pageId });
      const url = getPreviewUrl(result.id);
      window.open(url, "_blank");
      notifications.show({
        title: t("previewCreated", "Preview created"),
        message: t("previewOpenedInNewTab", "Preview opened in a new tab"),
        color: "green",
      });
    } catch (err) {
      notifications.show({
        title: t("error", "Error"),
        message: err instanceof Error ? err.message : t("unknownError"),
        color: "red",
      });
    }
  };

  return (
    <Popover
      opened={opened}
      onChange={(o) => (o ? toggle() : close())}
      position="bottom"
      withArrow
      shadow="md"
    >
      <Popover.Target>
        <Tooltip label={t("previews", "Previews")}>
          <Indicator
            label={previewCount}
            size={14}
            disabled={previewCount === 0}
            offset={4}
            styles={{ indicator: { fontSize: 9, padding: 0 } }}
          >
            <ActionIcon variant="subtle" onClick={toggle}>
              <IconEye size={18} />
            </ActionIcon>
          </Indicator>
        </Tooltip>
      </Popover.Target>

      <Popover.Dropdown p="sm" style={{ width: "auto", minWidth: 280 }}>
        <Stack gap="xs">
          {/* Preview Inline Button */}
          <Button
            variant="default"
            size="xs"
            leftSection={<IconPlayerPlay size={14} />}
            onClick={handlePreviewInline}
            fullWidth
          >
            {t("previewInline", "Preview Inline")}
          </Button>

          {isLocal ? null : (
            <>
              <Divider label={t("shareableLinks", "Shareable Links")} labelPosition="center" />

              {/* Create New Shareable Preview */}
              <Button
                variant="light"
                size="xs"
                leftSection={<IconPlus size={14} />}
                onClick={handleCreateNew}
                loading={createMutation.isPending}
                fullWidth
              >
                {t("createNewPreview", "Create New Preview")}
              </Button>

              {/* Loading State */}
              {isLoading && (
                <Stack gap="xs">
                  <Skeleton height={50} radius="sm" />
                  <Skeleton height={50} radius="sm" />
                </Stack>
              )}

              {/* Error State */}
              {error && (
                <Text size="xs" c="red" ta="center">
                  {t("errorLoadingPreviews", "Error loading previews")}
                </Text>
              )}

              {/* Empty State */}
              {!isLoading && !error && previewCount === 0 && (
                <Text size="xs" c="dimmed" ta="center" py="sm">
                  {t("noPreviewsYet", "No previews yet")}
                </Text>
              )}

              {/* Preview List */}
              {previews?.items?.map((preview) => (
                <Paper
                  key={preview.id}
                  p="xs"
                  withBorder
                  radius="sm"
                  style={{ opacity: isExpired(preview.expiresAt) ? 0.5 : 1 }}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <Box style={{ flex: 1, minWidth: 0 }}>
                      <Group gap={4}>
                        <Text size="xs" fw={500} truncate>
                          {preview.pageName || t("untitledPage", "Untitled")}
                        </Text>
                        {isExpired(preview.expiresAt) && (
                          <Badge size="xs" color="red" variant="light">
                            {t("expired", "Expired")}
                          </Badge>
                        )}
                        {!preview.isPublic && (
                          <Badge size="xs" color="gray" variant="light">
                            {t("private", "Private")}
                          </Badge>
                        )}
                      </Group>
                      <Group gap={4}>
                        <Text size="xs" c="dimmed">
                          {formatRelativeDate(preview.createdAt)}
                        </Text>
                        {preview.viewCount > 0 && (
                          <Text size="xs" c="dimmed">
                            • {preview.viewCount} {t("views", "views")}
                          </Text>
                        )}
                      </Group>
                    </Box>

                    <Group gap={4}>
                      <Tooltip label={t("openInNewTab", "Open in New Tab")}>
                        <ActionIcon
                          size="sm"
                          variant="subtle"
                          onClick={() => handleOpenPreview(preview.id)}
                          aria-label={t("openInNewTab", "Open in New Tab")}
                        >
                          <IconExternalLink size={14} />
                        </ActionIcon>
                      </Tooltip>

                      <Tooltip label={t("copyLink", "Copy Link")}>
                        <ActionIcon
                          size="sm"
                          variant="subtle"
                          onClick={() => handleCopyLink(preview.id)}
                          aria-label={t("copyLink", "Copy Link")}
                        >
                          <IconLink size={14} />
                        </ActionIcon>
                      </Tooltip>

                      <Tooltip label={t("delete", "Delete")}>
                        <ActionIcon
                          size="sm"
                          variant="subtle"
                          color="red"
                          onClick={() => handleDelete(preview.id)}
                          loading={deleteMutation.isPending}
                          aria-label={t("delete", "Delete")}
                        >
                          <IconTrash size={14} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Group>
                </Paper>
              ))}
            </>
          )}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
