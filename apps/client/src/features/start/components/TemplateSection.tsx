/**
 * "Start from a template": page templates as one-click starters. Each creates a project with a
 * default theme and a home page filled from the template, then opens the editor.
 */

import { useState } from "react";
import {
  Card,
  Group,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
  UnstyledButton,
  type MantineColor,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  IconCreditCard,
  IconFile,
  IconLayoutDashboard,
  IconLogin,
  IconMail,
  IconRocket,
  type Icon,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { migratePageNodesToV9 } from "@shared/migrations";
import { pageTemplates, type PageTemplate } from "@features/pages/templates";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { createStarterProject, editorPathFor } from "../api/create-starter-project";

const TEMPLATE_ICONS: Record<string, Icon> = {
  blank: IconFile,
  landing: IconRocket,
  pricing: IconCreditCard,
  "auth-login": IconLogin,
  contact: IconMail,
  dashboard: IconLayoutDashboard,
};

const TEMPLATE_COLORS: Record<string, MantineColor> = {
  blank: "gray",
  landing: "blue",
  pricing: "teal",
  "auth-login": "violet",
  contact: "orange",
  dashboard: "indigo",
};

export function TemplateSection() {
  const { t } = useTranslation(["start", "projects"]);
  const navigate = useNavigate();
  const { isGuestMode, isAuthenticated } = useGuestMode();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const isLocal = !isAuthenticated || isGuestMode;

  const startFrom = async (template: PageTemplate) => {
    if (pendingId) return;
    setPendingId(template.id);
    try {
      const result = await createStarterProject({
        name: t(`start:templates.${template.id}.name`),
        themeName: t("start:defaultThemeName"),
        pageName: t("start:homePageName"),
        nodes: migratePageNodesToV9(template.nodes),
        isLocal,
      });
      void navigate(editorPathFor(result));
    } catch (error) {
      notifications.show({
        color: "red",
        title: t("start:errorTitle"),
        message: error instanceof Error ? error.message : t("start:failedToCreateProject"),
      });
    } finally {
      setPendingId(null);
    }
  };

  return (
    <Stack gap="md" component="section" id="templates" aria-labelledby="templates-heading">
      <Stack gap={2}>
        <Title order={2} size="h3" id="templates-heading">
          {t("start:templates.title")}
        </Title>
        <Text size="sm" c="dimmed">
          {t("start:templates.description")}
        </Text>
      </Stack>

      <SimpleGrid cols={{ base: 2, sm: 3, lg: 6 }} spacing="sm">
        {pageTemplates.map((template) => {
          const Icon = TEMPLATE_ICONS[template.id] ?? IconFile;
          const color = TEMPLATE_COLORS[template.id] ?? "blue";
          const busy = pendingId === template.id;

          return (
            <UnstyledButton
              key={template.id}
              onClick={() => void startFrom(template)}
              disabled={pendingId !== null}
              aria-busy={busy || undefined}
              aria-label={t("start:templates.startWith", {
                name: t(`start:templates.${template.id}.name`),
              })}
              style={{ height: "100%", borderRadius: "var(--mantine-radius-md)" }}
            >
              <Card
                withBorder
                radius="md"
                padding="md"
                h="100%"
                style={{ transition: "border-color 150ms" }}
              >
                <Stack gap="xs" h="100%">
                  <Group justify="space-between" align="flex-start" wrap="nowrap">
                    <ThemeIcon size="lg" radius="md" variant="light" color={color}>
                      <Icon size={20} aria-hidden />
                    </ThemeIcon>
                  </Group>
                  <div>
                    <Text fw={600} size="sm">
                      {t(`start:templates.${template.id}.name`)}
                    </Text>
                    <Text size="xs" c="dimmed" lineClamp={2}>
                      {t(`start:templates.${template.id}.description`)}
                    </Text>
                  </div>
                </Stack>
              </Card>
            </UnstyledButton>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
