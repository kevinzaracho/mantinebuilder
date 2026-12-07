import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Divider,
  Group,
  Paper,
  ScrollAreaAutosize,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import {
  IconArrowLeft,
  IconCheck,
  IconDice,
  IconPalette,
  IconCode,
  IconX,
  IconWaveSine,
  IconMoon,
  IconLeaf,
  IconSunset,
  IconFlower,
  IconBuilding,
  IconLayoutGrid,
  IconCandy,
  IconPlant,
  IconSnowflake,
  IconAlertTriangle,
  type Icon,
} from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import generate from "@good-ghosting/random-name-generator";
import { z } from "zod";
import { MantineThemeOverrideSchema } from "@shared/schemas";
import { DEFAULT_THEME_SERIALIZABLE } from "@shared/constants";
import { CustomTheme } from "./CustomTheme";
import { getErrorMessage } from "@lib/api/api-errors";
import { themeTemplates, type ThemeTemplate } from "@mantinebuilder/templates";
import { useMutationCreateTheme } from "../api/mutationsThemes";
import { useMutationCreateLocalTheme } from "@lib/storage";

// Map template icon strings to actual icons
const templateIcons: Record<string, Icon> = {
  IconPalette: IconPalette,
  IconCode: IconCode,
  IconWaveSine: IconWaveSine,
  IconMoon: IconMoon,
  IconLeaf: IconLeaf,
  IconSunset: IconSunset,
  IconFlower: IconFlower,
  IconBuilding: IconBuilding,
  IconLayoutGrid: IconLayoutGrid,
  IconCandy: IconCandy,
  IconPlant: IconPlant,
  IconSnowflake: IconSnowflake,
};

// Category colors
const categoryColors: Record<ThemeTemplate["category"], string> = {
  default: "blue",
  modern: "cyan",
  classic: "gray",
  vibrant: "pink",
  custom: "violet",
};

// Category label keys
const categoryLabelKeys: Record<ThemeTemplate["category"], string> = {
  default: "categoryDefault",
  modern: "categoryModern",
  classic: "categoryClassic",
  vibrant: "categoryVibrant",
  custom: "categoryCustom",
};

const NewThemeSchema = z.object({
  projectId: z.cuid(),
  name: z.string().min(1).max(100),
  json: MantineThemeOverrideSchema.optional(),
  setAsCurrentTheme: z.boolean().optional(),
});

function ThemeTemplateCard({
  template,
  isSelected,
  onSelect,
  disabled,
}: {
  template: ThemeTemplate;
  isSelected: boolean;
  onSelect: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation("projects");
  const IconComponent = templateIcons[template.icon] || IconPalette;

  return (
    <UnstyledButton onClick={onSelect} w="100%" h="100%" disabled={disabled}>
      <Card
        padding="md"
        radius="md"
        h="100%"
        style={{
          outline: isSelected
            ? "2px solid var(--mantine-color-blue-6)"
            : "1px solid var(--mantine-color-default-border)",
          outlineOffset: "-1px",
          transition: "outline 150ms ease, opacity 150ms ease",
          cursor: disabled ? "not-allowed" : "pointer",
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <Stack gap="xs" h="100%" justify="space-between">
          <Stack gap="xs">
            <Group justify="space-between" align="flex-start">
              <Group gap="xs">
                {/* Color preview circles */}
                <Box
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "var(--mantine-radius-md)",
                    background: template.preview.primaryColor,
                    border: "2px solid var(--mantine-color-default-border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <IconComponent size="1rem" color="white" />
                </Box>
              </Group>
              {isSelected && (
                <ThemeIcon size="sm" radius="xl" color="blue">
                  <IconCheck size="0.75rem" />
                </ThemeIcon>
              )}
            </Group>
            <Box>
              <Text fw={600} size="sm" mb={2}>
                {template.id === "mantine-default"
                  ? t("mantineDefault")
                  : template.id === "custom"
                    ? t("customTheme")
                    : template.name}
              </Text>
              <Text size="xs" c="dimmed" lineClamp={2}>
                {template.description}
              </Text>
            </Box>
          </Stack>
          <Badge size="xs" variant="light" color={categoryColors[template.category]}>
            {t(categoryLabelKeys[template.category])}
          </Badge>
        </Stack>
      </Card>
    </UnstyledButton>
  );
}

interface ThemeCreateContentProps {
  projectId: string;
  isLocal?: boolean;
}

export function ThemeCreateContent({ projectId, isLocal }: ThemeCreateContentProps) {
  const { t } = useTranslation(["projects", "sidebar"]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("mantine-default");

  const [editorValue, setEditorValue] = useState(() =>
    JSON.stringify(DEFAULT_THEME_SERIALIZABLE, null, 2),
  );

  const [setAsCurrentTheme, setSetAsCurrentTheme] = useState(false);
  const [themeName, setThemeName] = useState("");
  const [step, setStep] = useState<"config" | "json">("config");

  const navigate = useNavigate();

  const mutationCreateTheme = useMutationCreateTheme();
  const mutationCreateLocalTheme = useMutationCreateLocalTheme();
  const mutation = isLocal ? mutationCreateLocalTheme : mutationCreateTheme;

  async function checkBeforeSubmit() {
    const template = themeTemplates.find((t) => t.id === selectedTemplate);

    let themeJson: Record<string, unknown> | undefined;

    if (selectedTemplate === "custom") {
      // Custom: use editor value
      themeJson = JSON.parse(editorValue);
    } else if (template?.theme) {
      // Template with theme: use template theme
      themeJson = template.theme as Record<string, unknown>;
    }
    // else: mantine-default, no json needed

    const parseResult = NewThemeSchema.safeParse({
      projectId: projectId,
      name: themeName,
      json: themeJson,
      setAsCurrentTheme: setAsCurrentTheme || undefined,
    });

    if (!parseResult.success) {
      console.error("Validation error:", parseResult.error);
      return;
    }

    // Update modal to show loading state
    modals.updateModal({
      modalId: "create-theme",
      title: t("projects:createTheme"),
      size: "xl",
      scrollAreaComponent: ScrollAreaAutosize,
      closeOnCancel: false,
      closeOnConfirm: false,
      closeOnClickOutside: false,
      closeOnEscape: false,
      withCloseButton: false,
    });

    const localParam = isLocal ? "?local=true" : "";

    try {
      const result = await mutation.mutateAsync(parseResult.data);

      // Straight to the editor with a toast: the theme is created and ready to edit, so no
      // confirmation step stands between the person and their next action.
      modals.close("create-theme");
      notifications.show({
        title: t("projects:success"),
        message: t("projects:themeCreatedMessage", { name: result.name }),
        color: "green",
        icon: <IconCheck size="1rem" />,
      });
      void navigate(`/project/${projectId}/editor/theme/${result.id}${localParam}`);
    } catch (error) {
      console.error("Error creating theme:", error);

      notifications.show({
        title: t("projects:themeCreationFailed"),
        message: getErrorMessage(error),
        color: "red",
      });

      modals.updateModal({
        modalId: "create-theme",
        title: t("projects:createTheme"),
        size: "xl",
        scrollAreaComponent: ScrollAreaAutosize,
        closeOnCancel: true,
        closeOnConfirm: true,
        closeOnClickOutside: true,
        closeOnEscape: true,
        withCloseButton: true,
      });
    }
  }

  // Step 2: JSON Editor with summary (only for custom template)
  if (step === "json") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (mutation.isPending) return;
          void checkBeforeSubmit();
        }}
      >
        <Stack gap="md">
          {/* Summary Card */}
          <Paper withBorder p="sm" radius="md">
            <Group justify="space-between" wrap="nowrap">
              <Stack gap={4}>
                <Text size="xs" c="dimmed" tt="uppercase" fw={500}>
                  {t("creatingTheme")}
                </Text>
                <Text fw={600} size="lg" lh={1.2}>
                  {themeName || t("untitled")}
                </Text>
              </Stack>

              <Group gap="xs">
                <ThemeIcon
                  size="md"
                  radius="xl"
                  variant="light"
                  color={setAsCurrentTheme ? "green" : "gray"}
                >
                  {setAsCurrentTheme ? <IconCheck size="0.875rem" /> : <IconX size="0.875rem" />}
                </ThemeIcon>
                <Text size="sm" c={setAsCurrentTheme ? undefined : "dimmed"}>
                  {setAsCurrentTheme ? t("willBeProjectTheme") : t("wontBeProjectTheme")}
                </Text>
              </Group>
            </Group>
          </Paper>

          {/* JSON Editor */}
          <CustomTheme
            editorValue={editorValue}
            setEditorValue={setEditorValue}
            disabled={mutation.isPending}
          />

          {/* Actions */}
          <Group justify="space-between">
            <Button
              variant="subtle"
              leftSection={<IconArrowLeft size="1rem" />}
              onClick={() => setStep("config")}
              disabled={mutation.isPending}
            >
              {t("back")}
            </Button>
            <Button disabled={mutation.isPending} loading={mutation.isPending} type="submit">
              {t("createTheme")}
            </Button>
          </Group>
        </Stack>
      </form>
    );
  }

  // Step 1: Configuration with template selection
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();

        if (mutation.isPending) return;

        // If Custom template, go to JSON editor step
        if (selectedTemplate === "custom") {
          setStep("json");
          return;
        }

        // Otherwise, submit directly
        void checkBeforeSubmit();
      }}
    >
      <Stack gap="lg">
        {/* Local mode warning */}
        {isLocal && (
          <Alert icon={<IconAlertTriangle size="1rem" />} color="orange" variant="light">
            <Text size="sm">{t("sidebar:guestModeDescription")}</Text>
          </Alert>
        )}

        {/* Theme Name Section */}
        <Stack gap="xs">
          <TextInput
            name="name"
            label={t("projects:themeName")}
            placeholder={t("projects:enterThemeName")}
            data-autofocus
            disabled={mutation.isPending}
            value={themeName}
            onChange={(e) => setThemeName(e.currentTarget.value)}
            withAsterisk
            rightSection={
              <Tooltip label={t("generateRandomName")}>
                <ActionIcon
                  variant="subtle"
                  onClick={() => setThemeName(generate({ words: 3 }).dashed)}
                  disabled={mutation.isPending}
                  aria-label={t("generateRandomName")}
                >
                  <IconDice size="1rem" />
                </ActionIcon>
              </Tooltip>
            }
          />

          <Switch
            label={t("setAsProjectTheme")}
            description={t("setAsActiveDescription")}
            checked={setAsCurrentTheme}
            onChange={(event) => setSetAsCurrentTheme(event.currentTarget.checked)}
            disabled={mutation.isPending}
          />
        </Stack>

        <Divider />

        {/* Template Selection */}
        <Box>
          <Text size="sm" fw={500} mb="xs">
            {t("chooseThemeTemplate")}
          </Text>
          <SimpleGrid cols={3} spacing="sm">
            {themeTemplates.map((template) => (
              <ThemeTemplateCard
                key={template.id}
                template={template}
                isSelected={selectedTemplate === template.id}
                onSelect={() => setSelectedTemplate(template.id)}
                disabled={mutation.isPending}
              />
            ))}
          </SimpleGrid>
        </Box>

        {/* Actions */}
        <Group justify="end">
          <Text size="xs" c="dimmed">
            {t("customizeLater")}
          </Text>
          <Button
            disabled={mutation.isPending || !themeName.trim()}
            loading={mutation.isPending}
            type="submit"
          >
            {selectedTemplate === "custom" ? t("next") : t("createTheme")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
