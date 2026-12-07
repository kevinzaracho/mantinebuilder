/**
 * The start page's hero: "What do you want to build?" with a prompt box that opens the AI project
 * flow with the text already in it. Guests see the same hero with a sign-in hint instead.
 */

import { useId, useState, type KeyboardEvent } from "react";
import { Anchor, Button, Group, Paper, Stack, Text, Textarea, Title } from "@mantine/core";
import { IconSparkles } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { AUTH_APP_URL } from "@lib/app-urls";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { openCreateProjectWithAi } from "@features/ai/components/AiCreateProject";
import { detectShortcutPlatform, shortcutLabels } from "@features/shortcuts/format";

const SUGGESTION_KEYS = ["aiPlaceholder1", "aiPlaceholder3", "aiPlaceholder4"] as const;

/** Suggestions are full sentences; a chip shows the start of one, the full text fills the box. */
export function suggestionLabel(text: string, max = 46): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function StartComposer() {
  const { t } = useTranslation("start");
  const { isAuthenticated, isGuestMode } = useGuestMode();
  const [prompt, setPrompt] = useState("");
  const headingId = useId();
  const canUseAi = isAuthenticated && !isGuestMode;
  const submitHint = shortcutLabels("mod+enter", detectShortcutPlatform()).join(" ");

  const submit = () => {
    const text = prompt.trim();
    if (!text || !canUseAi) return;
    openCreateProjectWithAi(text);
    setPrompt("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <Stack component="section" aria-labelledby={headingId} gap="lg" align="center" pt="md">
      <Stack gap={6} align="center" ta="center">
        <Title order={1} id={headingId} size="h2">
          {t("composer.title")}
        </Title>
        <Text c="dimmed" maw={560}>
          {canUseAi ? t("composer.description") : t("composer.guestDescription")}
        </Text>
      </Stack>

      {canUseAi ? (
        <Stack gap="sm" w="100%" maw={760}>
          <Paper
            withBorder
            radius="lg"
            p="sm"
            shadow="sm"
            component="form"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Textarea
              aria-label={t("composer.label")}
              placeholder={t(SUGGESTION_KEYS[0])}
              autosize
              minRows={2}
              maxRows={6}
              variant="unstyled"
              size="md"
              value={prompt}
              onChange={(event) => setPrompt(event.currentTarget.value)}
              onKeyDown={handleKeyDown}
            />
            <Group justify="space-between" wrap="nowrap" mt={4} gap="sm">
              <Text size="xs" c="dimmed">
                {t("composer.hint", { keys: submitHint })}
              </Text>
              <Button
                type="submit"
                leftSection={<IconSparkles size={16} aria-hidden />}
                disabled={prompt.trim().length === 0}
              >
                {t("composer.submit")}
              </Button>
            </Group>
          </Paper>

          <Group
            gap="xs"
            justify="center"
            aria-label={t("composer.suggestions")}
            component="ul"
            style={{ listStyle: "none", margin: 0, padding: 0 }}
          >
            {SUGGESTION_KEYS.map((key) => (
              <li key={key}>
                <Button
                  variant="default"
                  radius="xl"
                  size="compact-sm"
                  title={t(key)}
                  onClick={() => setPrompt(t(key))}
                >
                  {suggestionLabel(t(key))}
                </Button>
              </li>
            ))}
          </Group>
        </Stack>
      ) : (
        <Group gap="sm" justify="center">
          <Button
            component="a"
            href={AUTH_APP_URL}
            leftSection={<IconSparkles size={16} aria-hidden />}
            variant="light"
          >
            {t("composer.signInForAi")}
          </Button>
          <Anchor size="sm" href="#templates">
            {t("composer.orTemplates")}
          </Anchor>
        </Group>
      )}
    </Stack>
  );
}
