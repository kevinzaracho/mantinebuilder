import {
  ActionIcon,
  Alert,
  Button,
  Group,
  Loader,
  Menu,
  MenuDropdown,
  MenuItem,
  MenuTarget,
  Paper,
  Skeleton,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconDotsVertical, IconFile, IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { Link, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import {
  useQueryLocalPages,
  useMutationCreateLocalPage,
  useMutationDeleteLocalPage,
  useMutationUpdateLocalPage,
  type LocalPageSummary,
} from "@lib/storage";
import { formatRelativeDate } from "@shared/utils";
import { focusOnMount } from "@mantinebuilder/shared/utils";

export function PagesSidebarLocal() {
  const { t } = useTranslation("pages");
  const { projectId } = useParams();
  const { isPending, isRefetching } = useQueryLocalPages(projectId ?? null);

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
          {isPending || isRefetching ? <Loader size="xs" /> : null}
          <PageCreateLocal projectId={projectId ?? ""} />
        </Group>
      </Group>

      <PagesListLocal projectId={projectId ?? ""} />
    </Stack>
  );
}

function PageCreateLocal({ projectId }: { projectId: string }) {
  const { t } = useTranslation("pages");
  const createMutation = useMutationCreateLocalPage();

  const handleCreate = () => {
    modals.open({
      modalId: "create-local-page",
      title: t("createPage"),
      children: <CreatePageModal projectId={projectId} />,
    });
  };

  return (
    <Tooltip label={t("createPage")}>
      <ActionIcon
        variant="subtle"
        size="sm"
        onClick={handleCreate}
        loading={createMutation.isPending}
        aria-label={t("createPage")}
      >
        <IconPlus size="1rem" />
      </ActionIcon>
    </Tooltip>
  );
}

function CreatePageModal({ projectId }: { projectId: string }) {
  const { t } = useTranslation("pages");
  const createMutation = useMutationCreateLocalPage();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;

    if (!name.trim()) return;

    try {
      await createMutation.mutateAsync({ projectId, name: name.trim() });
      modals.close("create-local-page");
      notifications.show({
        title: t("success"),
        message: t("pageCreatedMessage", { name: name.trim() }),
        color: "green",
      });
    } catch (error) {
      notifications.show({
        title: t("error"),
        message: error instanceof Error ? error.message : t("pageCreationFailed"),
        color: "red",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <TextInput
          name="name"
          label={t("pageName")}
          placeholder={t("enterPageName")}
          required
          ref={focusOnMount}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={() => modals.close("create-local-page")}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={createMutation.isPending}>
            {t("create")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

function PagesListLocal({ projectId }: { projectId: string }) {
  const { t } = useTranslation("pages");
  const { data: pages, isPending, isError } = useQueryLocalPages(projectId);

  if (isPending) {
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

  if (isError) {
    return (
      <Alert title={t("error")} color="red" variant="filled">
        {t("pagesLoadError")}
      </Alert>
    );
  }

  if (!pages || pages.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        {t("noPagesYet")}
      </Text>
    );
  }

  return (
    <Stack gap="xs">
      {pages.map((page) => (
        <PageItemLocal key={page.id} page={page} projectId={projectId} />
      ))}
    </Stack>
  );
}

function PageItemLocal({ page, projectId }: { page: LocalPageSummary; projectId: string }) {
  const { t } = useTranslation("pages");
  const deleteMutation = useMutationDeleteLocalPage();

  const handleDelete = () => {
    modals.openConfirmModal({
      title: t("deletePage"),
      children: <Text size="sm">{t("areYouSureDeletePage", { name: page.name })}</Text>,
      labels: { confirm: t("delete"), cancel: t("cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => {
        deleteMutation.mutate({ projectId, pageId: page.id });
      },
    });
  };

  const handleRename = () => {
    modals.open({
      modalId: "rename-local-page",
      title: t("renamePage"),
      children: <RenamePageModal projectId={projectId} pageId={page.id} currentName={page.name} />,
    });
  };

  return (
    <Paper shadow="xs" p="md">
      <Group display="grid" style={{ gridTemplateColumns: "1fr auto" }}>
        <Stack gap="0.25rem">
          <Text fw={500}>{page.name}</Text>
          <Text size="xs" c="dimmed">
            {t("updated", { time: formatRelativeDate(page.updatedAt) })}
          </Text>
        </Stack>

        <Group gap="xs">
          <Menu>
            <Tooltip label={t("moreOptions")}>
              <MenuTarget>
                <ActionIcon variant="subtle" aria-label={t("moreOptions")}>
                  <IconDotsVertical size="1rem" />
                </ActionIcon>
              </MenuTarget>
            </Tooltip>

            <MenuDropdown>
              <MenuItem leftSection={<IconPencil size="1rem" />} onClick={handleRename}>
                {t("rename")}
              </MenuItem>
              <MenuItem color="red" leftSection={<IconTrash size="1rem" />} onClick={handleDelete}>
                {t("delete")}
              </MenuItem>
            </MenuDropdown>
          </Menu>

          <Button size="xs" component={Link} to={`page/${page.id}?local=true`}>
            {t("open")}
          </Button>
        </Group>
      </Group>
    </Paper>
  );
}

function RenamePageModal({
  projectId,
  pageId,
  currentName,
}: {
  projectId: string;
  pageId: string;
  currentName: string;
}) {
  const { t } = useTranslation("pages");
  const updateMutation = useMutationUpdateLocalPage();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;

    if (!name.trim()) return;

    try {
      await updateMutation.mutateAsync({
        projectId,
        pageId,
        data: { name: name.trim() },
      });
      modals.close("rename-local-page");
      notifications.show({
        title: t("success"),
        message: t("pageRenamed"),
        color: "green",
      });
    } catch (error) {
      notifications.show({
        title: t("error"),
        message: error instanceof Error ? error.message : t("renameFailed"),
        color: "red",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <TextInput
          name="name"
          label={t("pageName")}
          placeholder={t("enterPageName")}
          defaultValue={currentName}
          required
          ref={focusOnMount}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={() => modals.close("rename-local-page")}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={updateMutation.isPending}>
            {t("rename")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
