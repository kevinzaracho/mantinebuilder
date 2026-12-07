import {
  ActionIcon,
  Alert,
  Button,
  Group,
  Menu,
  MenuDropdown,
  MenuTarget,
  Paper,
  Skeleton,
  Stack,
  Switch,
  Text,
  Tooltip,
} from "@mantine/core";
import { IconDotsVertical } from "@tabler/icons-react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useQueryProjectDetails } from "../api/queryProjectDetails";
import { useQueryThemes } from "../api/queryThemes";
import { ThemeDelete } from "./ThemeDelete";
import { ThemeRename } from "./ThemeRename";
import { useMutationSetCurrentTheme } from "../hooks/useCurrentTheme";
import { canEdit, isOwner } from "@shared/roles";
import { formatRelativeDate } from "@shared/utils";

export function ThemesList({ projectId }: { projectId: string }) {
  const { t } = useTranslation("projects");
  const { queryThemes } = useQueryThemes({ projectId });
  const { queryProjectDetails } = useQueryProjectDetails();
  const { mutationSetCurrentTheme } = useMutationSetCurrentTheme();

  const currentThemeId = queryProjectDetails.data?.currentTheme?.id ?? null;
  const userRole = queryProjectDetails.data?.yourRole;
  const userCanEdit = canEdit(userRole);
  const userIsOwner = isOwner(userRole);

  if (queryThemes.isPending) {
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

  if (queryThemes.isError) {
    return (
      <Alert title={t("error")} color="red" variant="filled">
        {t("themesLoadError")}
      </Alert>
    );
  }

  const themes = queryThemes.data ?? [];

  if (themes.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        {t("noThemesYet")}
      </Text>
    );
  }

  const handleToggleCurrentTheme = (themeId: string, isCurrentlyActive: boolean) => {
    mutationSetCurrentTheme.mutate({
      projectId,
      themeId: isCurrentlyActive ? null : themeId,
    });
  };

  return (
    <Stack gap="xs">
      {themes.map((theme) => {
        const isActive = currentThemeId === theme.id;

        return (
          <Paper key={theme.id} shadow="xs" p="md">
            <Group display={"grid"} style={{ gridTemplateColumns: "1fr auto" }}>
              <Stack gap="0.25rem">
                <Text fw={500}>{theme.name}</Text>
                <Text size="xs" c="dimmed">
                  {t("updated", { time: formatRelativeDate(theme.updatedAt) })}
                </Text>
              </Stack>

              <Group gap={"xs"}>
                {userIsOwner ? (
                  <Menu>
                    <MenuTarget>
                      <Tooltip label={t("moreOptions")}>
                        <ActionIcon variant="subtle" aria-label={t("moreOptions")}>
                          <IconDotsVertical size={"1rem"} />
                        </ActionIcon>
                      </Tooltip>
                    </MenuTarget>

                    <MenuDropdown>
                      <ThemeRename
                        themeId={theme.id}
                        currentName={theme.name}
                        projectId={projectId}
                      />

                      <ThemeDelete
                        themeId={theme.id}
                        themeName={theme.name}
                        projectId={projectId}
                        isActiveTheme={isActive}
                      />
                    </MenuDropdown>
                  </Menu>
                ) : null}

                <Tooltip
                  label={
                    !userCanEdit
                      ? t("noPermissionChangeActiveTheme")
                      : isActive
                        ? t("activeTheme")
                        : t("setAsActive")
                  }
                >
                  <span>
                    <Switch
                      size="xs"
                      checked={isActive}
                      disabled={!userCanEdit || isActive || mutationSetCurrentTheme.isPending}
                      onChange={() => handleToggleCurrentTheme(theme.id, isActive)}
                    />
                  </span>
                </Tooltip>

                <Button size="xs" component={Link} to={`editor/theme/${theme.id}`}>
                  {t("edit")}
                </Button>
              </Group>
            </Group>
          </Paper>
        );
      })}
    </Stack>
  );
}
