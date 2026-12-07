import {
  ActionIcon,
  Box,
  Button,
  Group,
  Loader,
  Menu,
  MenuDropdown,
  MenuItem,
  MenuTarget,
  Paper,
  Radio,
  Stack,
  Switch,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import {
  IconColorSwatch,
  IconDotsVertical,
  IconPlus,
  IconTrash,
  IconPencil,
  IconPalette,
  IconCode,
} from "@tabler/icons-react";
import { Link, useParams, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import {
  useQueryLocalThemes,
  useQueryLocalCurrentTheme,
  useMutationCreateLocalTheme,
  useMutationDeleteLocalTheme,
  useMutationUpdateLocalTheme,
  useMutationSetCurrentLocalTheme,
  type LocalThemeSummary,
} from "@lib/storage";
import { formatRelativeDate } from "@shared/utils";
import { DEFAULT_THEME_SERIALIZABLE } from "@shared/constants";
import { CustomTheme } from "./CustomTheme";
import { focusOnMount } from "@mantinebuilder/shared/utils";

export function ThemesLocal() {
  const { t } = useTranslation("projects");
  const { projectId } = useParams();
  const { data: themes, isPending, isRefetching } = useQueryLocalThemes(projectId ?? null);
  const { data: currentTheme } = useQueryLocalCurrentTheme(projectId ?? null);
  const createMutation = useMutationCreateLocalTheme();

  const handleCreateTheme = () => {
    modals.open({
      modalId: "create-local-theme",
      title: t("createTheme"),
      children: <CreateThemeModal projectId={projectId!} />,
    });
  };

  return (
    <Stack gap={"xs"}>
      <Group justify="space-between">
        <Group gap={"xs"}>
          <ThemeIcon variant="transparent" size={"md"}>
            <IconColorSwatch size={"1rem"} />
          </ThemeIcon>

          <Text size="sm" fw={"bold"}>
            {t("themes")}
          </Text>
        </Group>

        <Group gap={"xs"}>
          {isPending || isRefetching ? <Loader size={"xs"} /> : null}

          <Tooltip label={t("createTheme")}>
            <ActionIcon
              variant="subtle"
              size="sm"
              onClick={handleCreateTheme}
              loading={createMutation.isPending}
              aria-label={t("createTheme")}
            >
              <IconPlus size="1rem" />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>

      {themes?.length === 0 && (
        <Text size="sm" c="dimmed">
          {t("noThemesYet")}
        </Text>
      )}

      {themes?.map((theme) => (
        <ThemeItem
          key={theme.id}
          theme={theme}
          projectId={projectId!}
          currentThemeId={currentTheme?.id ?? null}
        />
      ))}
    </Stack>
  );
}

function ThemeItem({
  theme,
  projectId,
  currentThemeId,
}: {
  theme: LocalThemeSummary;
  projectId: string;
  currentThemeId: string | null;
}) {
  const { t } = useTranslation("projects");
  const deleteMutation = useMutationDeleteLocalTheme();
  const setCurrentThemeMutation = useMutationSetCurrentLocalTheme();

  const isActive = currentThemeId === theme.id;

  const handleDelete = () => {
    modals.openConfirmModal({
      title: t("deleteTheme"),
      children: <Text size="sm">{t("areYouSureDeleteTheme", { name: theme.name })}</Text>,
      labels: { confirm: t("delete"), cancel: t("cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => {
        deleteMutation.mutate({ projectId, themeId: theme.id });
      },
    });
  };

  const handleRename = () => {
    modals.open({
      modalId: "rename-local-theme",
      title: t("renameTheme"),
      children: (
        <RenameThemeModal projectId={projectId} themeId={theme.id} currentName={theme.name} />
      ),
    });
  };

  const handleToggleActive = () => {
    setCurrentThemeMutation.mutate({
      projectId,
      themeId: isActive ? null : theme.id,
    });
  };

  return (
    <Paper withBorder radius="md" p="sm">
      <Group justify="space-between">
        <Stack gap={2} style={{ overflow: "hidden", flex: 1 }}>
          <Text
            size="sm"
            fw={500}
            style={{
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              overflow: "hidden",
            }}
          >
            {theme.name}
          </Text>
          <Text size="xs" c="dimmed">
            {formatRelativeDate(theme.updatedAt)}
          </Text>
        </Stack>

        <Group gap="xs">
          <Menu>
            <MenuTarget>
              <ActionIcon variant="subtle" size="sm">
                <IconDotsVertical size="1rem" />
              </ActionIcon>
            </MenuTarget>
            <MenuDropdown>
              <MenuItem leftSection={<IconPencil size="1rem" />} onClick={handleRename}>
                {t("rename")}
              </MenuItem>
              <MenuItem
                color="red"
                leftSection={<IconTrash size="1rem" />}
                onClick={handleDelete}
                disabled={isActive}
              >
                {t("delete")}
              </MenuItem>
            </MenuDropdown>
          </Menu>

          <Tooltip label={isActive ? t("activeTheme") : t("setAsActive")}>
            <span>
              <Switch
                size="xs"
                checked={isActive}
                disabled={setCurrentThemeMutation.isPending}
                onChange={handleToggleActive}
              />
            </span>
          </Tooltip>

          <Button
            size="compact-xs"
            component={Link}
            to={`/project/${projectId}/editor/theme/${theme.id}?local=true`}
          >
            {t("edit")}
          </Button>
        </Group>
      </Group>
    </Paper>
  );
}

function CreateThemeModal({ projectId }: { projectId: string }) {
  const { t } = useTranslation("projects");
  const navigate = useNavigate();
  const createMutation = useMutationCreateLocalTheme();
  const [themeName, setThemeName] = useState("");
  const [themeType, setThemeType] = useState<"DEFAULT_THEME" | "CUSTOM_JSON">("DEFAULT_THEME");
  const [step, setStep] = useState<"config" | "json">("config");
  const [editorValue, setEditorValue] = useState(() =>
    JSON.stringify(DEFAULT_THEME_SERIALIZABLE, null, 2),
  );

  const handleSubmit = async () => {
    if (!themeName.trim()) return;

    try {
      let json = {};

      if (themeType === "DEFAULT_THEME") {
        json = DEFAULT_THEME_SERIALIZABLE;
      } else {
        try {
          json = JSON.parse(editorValue);
        } catch {
          notifications.show({
            title: t("error"),
            message: t("invalidJson"),
            color: "red",
          });
          return;
        }
      }

      const theme = await createMutation.mutateAsync({
        projectId,
        name: themeName.trim(),
        json,
      });

      modals.close("create-local-theme");
      notifications.show({
        title: t("success"),
        message: t("themeCreatedMessage", { name: themeName.trim() }),
        color: "green",
      });

      // Navigate to theme editor
      void navigate(`/project/${projectId}/editor/theme/${theme.id}?local=true`);
    } catch (error) {
      notifications.show({
        title: t("error"),
        message: error instanceof Error ? error.message : t("themeCreationFailed"),
        color: "red",
      });
    }
  };

  // Step 2: JSON Editor
  if (step === "json") {
    return (
      <Stack gap="md">
        <CustomTheme
          editorValue={editorValue}
          setEditorValue={setEditorValue}
          disabled={createMutation.isPending}
        />
        <Group justify="space-between">
          <Button
            variant="subtle"
            onClick={() => setStep("config")}
            disabled={createMutation.isPending}
          >
            {t("back")}
          </Button>
          <Button loading={createMutation.isPending} onClick={() => void handleSubmit()}>
            {t("create")}
          </Button>
        </Group>
      </Stack>
    );
  }

  // Step 1: Config
  return (
    <Stack gap="md">
      <TextInput
        label={t("themeName")}
        placeholder={t("enterThemeName")}
        value={themeName}
        onChange={(e) => setThemeName(e.currentTarget.value)}
        required
        ref={focusOnMount}
      />

      <Text size="sm" fw={500}>
        {t("themeType")}
      </Text>

      <Radio.Group value={themeType} onChange={(v) => setThemeType(v as typeof themeType)}>
        <Stack gap="xs">
          <Radio.Card radius="md" value="DEFAULT_THEME" p="sm">
            <Group wrap="nowrap" align="flex-start">
              <Radio.Indicator />
              <Box>
                <Group gap="xs" mb={4}>
                  <ThemeIcon size="sm" variant="light" color="gray">
                    <IconPalette size="0.875rem" />
                  </ThemeIcon>
                  <Text size="sm" fw={500}>
                    {t("defaultTheme")}
                  </Text>
                </Group>
                <Text size="xs" c="dimmed">
                  {t("defaultThemeDescription")}
                </Text>
              </Box>
            </Group>
          </Radio.Card>

          <Radio.Card radius="md" value="CUSTOM_JSON" p="sm">
            <Group wrap="nowrap" align="flex-start">
              <Radio.Indicator />
              <Box>
                <Group gap="xs" mb={4}>
                  <ThemeIcon size="sm" variant="light" color="gray">
                    <IconCode size="0.875rem" />
                  </ThemeIcon>
                  <Text size="sm" fw={500}>
                    {t("customJsonName")}
                  </Text>
                </Group>
                <Text size="xs" c="dimmed">
                  {t("importThemeDescription")}
                </Text>
              </Box>
            </Group>
          </Radio.Card>
        </Stack>
      </Radio.Group>

      <Group justify="flex-end">
        <Button variant="default" onClick={() => modals.close("create-local-theme")}>
          {t("cancel")}
        </Button>
        {themeType === "CUSTOM_JSON" ? (
          <Button onClick={() => setStep("json")} disabled={!themeName.trim()}>
            {t("next")}
          </Button>
        ) : (
          <Button
            onClick={() => void handleSubmit()}
            loading={createMutation.isPending}
            disabled={!themeName.trim()}
          >
            {t("create")}
          </Button>
        )}
      </Group>
    </Stack>
  );
}

function RenameThemeModal({
  projectId,
  themeId,
  currentName,
}: {
  projectId: string;
  themeId: string;
  currentName: string;
}) {
  const { t } = useTranslation("projects");
  const updateMutation = useMutationUpdateLocalTheme();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;

    if (!name.trim()) return;

    try {
      await updateMutation.mutateAsync({
        projectId,
        themeId,
        data: { name: name.trim() },
      });
      modals.close("rename-local-theme");
      notifications.show({
        title: t("success"),
        message: t("themeRenamed"),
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
          label={t("themeName")}
          placeholder={t("enterThemeName")}
          defaultValue={currentName}
          required
          ref={focusOnMount}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={() => modals.close("rename-local-theme")}>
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
