import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Menu,
  MenuDivider,
  MenuDropdown,
  MenuItem,
  MenuTarget,
  Paper,
  Skeleton,
  Stack,
  Text,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import {
  IconCopy,
  IconDotsVertical,
  IconFile,
  IconHome,
  IconHomePlus,
  IconHomeOff,
} from "@tabler/icons-react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { notifications } from "@mantine/notifications";
import { useQueryProjectDetails } from "@features/projects/api/queryProjectDetails";
import { useQueryPages } from "../api/queryPages";
import { useMutationDuplicatePage, useMutationSetHomePage } from "../api/mutationsPages";
import { PageCreate } from "./PageCreate";
import { PageDelete } from "./PageDelete";
import { PageRename } from "./PageRename";
import { canEdit } from "@shared/roles";
import { formatRelativeDate } from "@shared/utils";

export function PagesSidebar() {
  const { t } = useTranslation("pages");
  const { queryProjectDetails } = useQueryProjectDetails();
  const projectId = queryProjectDetails.data?.projectId ?? "";

  const { queryPages } = useQueryPages({ projectId });

  const userRole = queryProjectDetails.data?.yourRole;
  const userCanEdit = canEdit(userRole);

  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Group gap="xs">
          <ThemeIcon variant="transparent" size="md">
            <IconFile size="1rem" />
          </ThemeIcon>

          <Text size="sm" fw="bold">
            {t("pages")}
          </Text>
        </Group>

        <Group gap="xs">
          {queryPages.isPending || queryPages.isRefetching ? <Loader size="xs" /> : null}

          {userCanEdit ? <PageCreate projectId={projectId} /> : null}
        </Group>
      </Group>

      <PagesList projectId={projectId} />
    </Stack>
  );
}

function PagesList({ projectId }: { projectId: string }) {
  const { t } = useTranslation("pages");
  const { queryPages } = useQueryPages({ projectId });
  const { queryProjectDetails } = useQueryProjectDetails();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const userRole = queryProjectDetails.data?.yourRole;
  const userCanEdit = canEdit(userRole);
  const homePageId = queryProjectDetails.data?.homePageId ?? null;
  const previewPageId = searchParams.get("preview");

  const duplicateMutation = useMutationDuplicatePage();
  const setHomeMutation = useMutationSetHomePage();

  // The "active" page is either the one in ?preview= or the home page
  const activePageId = previewPageId ?? homePageId;

  const handlePreview = (pageId: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (pageId === homePageId && !previewPageId) {
        // Already showing home, do nothing
        return next;
      }
      if (pageId === homePageId) {
        // Go back to home: remove preview param
        next.delete("preview");
      } else {
        next.set("preview", pageId);
      }
      return next;
    });
  };

  const handleDuplicate = (pageId: string) => {
    duplicateMutation.mutate(
      { pageId, projectId },
      {
        onSuccess: (data) => {
          notifications.show({
            title: t("pageDuplicated"),
            message: t("pageDuplicatedMessage", { name: data.name }),
            color: "green",
          });
          void navigate(`page/${data.id}`);
        },
        onError: () => {
          notifications.show({
            title: t("error"),
            message: t("pageDuplicationFailed"),
            color: "red",
          });
        },
      },
    );
  };

  const handleSetHome = (pageId: string, pageName: string) => {
    const isAlreadyHome = homePageId === pageId;
    setHomeMutation.mutate(
      { projectId, pageId: isAlreadyHome ? null : pageId },
      {
        onSuccess: () => {
          notifications.show({
            title: isAlreadyHome ? t("homePageRemoved") : t("homePageSet"),
            message: isAlreadyHome
              ? t("homePageRemovedMessage")
              : t("homePageSetMessage", { name: pageName }),
            color: "green",
          });
        },
        onError: () => {
          notifications.show({
            title: t("error"),
            message: t("homePageFailed"),
            color: "red",
          });
        },
      },
    );
  };

  if (queryPages.isPending) {
    return (
      <Stack gap="xs">
        {Array.from({ length: 3 }).map((_, index) => (
          <Paper key={index} withBorder radius="md" p="md">
            <Skeleton height={12} width="55%" radius="xl" />
          </Paper>
        ))}
      </Stack>
    );
  }

  if (queryPages.isError) {
    return (
      <Alert title={t("error")} color="red" variant="filled">
        {t("pagesLoadError")}
      </Alert>
    );
  }

  const pages = queryPages.data ?? [];

  if (pages.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        {t("noPagesYet")}
      </Text>
    );
  }

  return (
    <Stack gap="xs">
      {pages.map((page) => {
        const isActive = activePageId === page.id;
        const isHome = homePageId === page.id;

        return (
          <Paper
            key={page.id}
            shadow="xs"
            p="md"
            style={{
              cursor: "pointer",
              outline: isActive ? "2px solid var(--mantine-primary-color-filled)" : undefined,
              outlineOffset: isActive ? "-2px" : undefined,
              borderRadius: "var(--mantine-radius-md)",
            }}
            onClick={() => handlePreview(page.id)}
          >
            <Group display="grid" style={{ gridTemplateColumns: "1fr auto" }}>
              <Stack gap="0.25rem">
                <Group gap="xs">
                  <Text fw={500}>{page.name}</Text>
                  {isHome && (
                    <Badge size="xs" variant="light" leftSection={<IconHome size="0.6rem" />}>
                      {t("homePage")}
                    </Badge>
                  )}
                </Group>
                <Text size="xs" c="dimmed">
                  {t("updated", { time: formatRelativeDate(page.updatedAt) })}
                </Text>
              </Stack>

              <Group gap="xs">
                {userCanEdit ? (
                  <Menu>
                    <Tooltip label={t("moreOptions")}>
                      <MenuTarget>
                        <ActionIcon
                          variant="subtle"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={t("moreOptions")}
                        >
                          <IconDotsVertical size="1rem" />
                        </ActionIcon>
                      </MenuTarget>
                    </Tooltip>

                    <MenuDropdown>
                      <MenuItem
                        leftSection={<IconCopy size="1rem" />}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicate(page.id);
                        }}
                      >
                        {t("duplicateAndOpen")}
                      </MenuItem>

                      <MenuItem
                        leftSection={
                          isHome ? <IconHomeOff size="1rem" /> : <IconHomePlus size="1rem" />
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSetHome(page.id, page.name);
                        }}
                      >
                        {isHome ? t("removeAsHome") : t("setAsHome")}
                      </MenuItem>

                      <MenuDivider />

                      <PageRename pageId={page.id} currentName={page.name} projectId={projectId} />

                      <PageDelete pageId={page.id} pageName={page.name} projectId={projectId} />
                    </MenuDropdown>
                  </Menu>
                ) : null}

                <Button
                  size="xs"
                  component={Link}
                  to={`page/${page.id}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {t("open")}
                </Button>
              </Group>
            </Group>
          </Paper>
        );
      })}
    </Stack>
  );
}
