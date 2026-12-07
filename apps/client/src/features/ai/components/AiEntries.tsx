import { Alert, Button, Group, Loader, Paper, Spoiler, Stack, Text, Tooltip } from "@mantine/core";
import { IconCheck, IconArrowBackUp } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { AiEntry } from "../store/ai-conversation-store";

export interface AiEntriesProps {
  entries: AiEntry[];
  running: boolean;
  canUndoStep(stepId: string): boolean;
  onUndoStep(stepId: string): void;
}

/** The conversation: what was asked, what Claude said, and each change as a step. */
export function AiEntries({ entries, running, canUndoStep, onUndoStep }: AiEntriesProps) {
  const { t } = useTranslation("ai");

  if (entries.length === 0 && !running) {
    return (
      <Text size="sm" c="dimmed">
        {t("panel.empty")}
      </Text>
    );
  }

  return (
    <Stack
      gap="sm"
      aria-live="polite"
      aria-relevant="additions"
      role="log"
      aria-label={t("panel.streamRegion")}
    >
      {entries.map((entry) => (
        <EntryView
          key={entry.id}
          entry={entry}
          canUndo={entry.kind === "step" ? canUndoStep(entry.id) : false}
          onUndo={() => {
            if (entry.kind === "step") onUndoStep(entry.id);
          }}
        />
      ))}
      {running && (
        <Group gap="xs" aria-live="polite">
          <Loader size="xs" />
          <Text size="sm" c="dimmed">
            {t("panel.working")}
          </Text>
        </Group>
      )}
    </Stack>
  );
}

function EntryView({
  entry,
  canUndo,
  onUndo,
}: {
  entry: AiEntry;
  canUndo: boolean;
  onUndo(): void;
}) {
  const { t } = useTranslation("ai");
  switch (entry.kind) {
    case "user":
      return (
        <Paper p="xs" radius="md" bg="var(--mantine-primary-color-light)" ml="xl">
          <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
            {entry.text}
          </Text>
          {entry.imageCount > 0 && (
            <Text size="xs" c="dimmed">
              {t("panel.imageCount", { count: entry.imageCount })}
            </Text>
          )}
        </Paper>
      );
    case "assistant":
      return (
        <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
          {entry.text}
        </Text>
      );
    case "thinking":
      return (
        <Spoiler maxHeight={48} showLabel={t("panel.showMore")} hideLabel={t("panel.showLess")}>
          <Text size="xs" c="dimmed" fs="italic" style={{ whiteSpace: "pre-wrap" }}>
            {entry.text}
          </Text>
        </Spoiler>
      );
    case "step": {
      const label = t(entry.text.key, entry.text.values);
      return (
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
            <IconCheck size={14} aria-hidden />
            <Text size="sm" truncate>
              {entry.undone ? t("panel.undone", { step: label }) : label}
            </Text>
          </Group>
          {!entry.undone && (
            <Tooltip label={t("panel.undoStepHint")} disabled={canUndo}>
              <Button
                size="compact-xs"
                variant="subtle"
                leftSection={<IconArrowBackUp size={12} />}
                disabled={!canUndo}
                onClick={onUndo}
              >
                {t("panel.undoStep")}
              </Button>
            </Tooltip>
          )}
        </Group>
      );
    }
    case "error":
      return (
        <Alert color="red" variant="light" role="alert">
          {t(entry.key, entry.values)}
        </Alert>
      );
    case "notice":
      return (
        <Text size="xs" c="dimmed">
          {t(entry.key)}
        </Text>
      );
  }
}
