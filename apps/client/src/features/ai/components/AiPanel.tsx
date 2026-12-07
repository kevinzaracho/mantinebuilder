/**
 * The AI panel for one page: the conversation, the composer, usage and stop. It sits next to the
 * inspector (a tab), and the empty page shows the same composer as a large prompt.
 */

import { Box, Button, Group, ScrollArea, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useEffect, useMemo } from "react";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { useAiConversationStore, selectConversation } from "../store/ai-conversation-store";
import {
  canUndoPageStep,
  clearPageConversation,
  loadPageConversation,
  sendPageRequest,
  stopRequest,
  undoPageStep,
} from "../ai-session";
import { remainingOf, useAiUsage } from "../hooks/use-ai-usage";
import { AiComposer } from "./AiComposer";
import { AiEntries } from "./AiEntries";
import { AiSignInCta } from "./AiSignInCta";
import { suggestionsFor } from "./suggestions";
import type { AiImage } from "../run/user-message";

export interface AiPanelProps {
  projectId: string;
  pageId: string;
  /** Local (guest) projects cannot use AI: they have no project on the server. */
  localProject: boolean;
}

export function AiPanel({ projectId, pageId, localProject }: AiPanelProps) {
  const { t } = useTranslation("ai");
  const { isAuthenticated } = useGuestMode();
  const conversation = useAiConversationStore(selectConversation(pageId));
  const focusRequest = useAiConversationStore((state) => state.focusRequest);
  const selectedNodeId = usePageEditorStore((state) => state.selectedNodeId);
  const selectedType = usePageEditorStore((state) =>
    state.selectedNodeId ? (state.getNodeById(state.selectedNodeId)?.type ?? null) : null,
  );
  // Subscribing to the nodes re-renders the panel when the page changes, so "Undo this step" follows.
  const nodesJson = usePageEditorStore((state) => state.nodesJson);
  const pageIsEmpty = nodesJson.length === 0;
  const usage = useAiUsage(isAuthenticated && !localProject);

  const canUse = isAuthenticated && !localProject;

  // The saved conversation of this page is loaded once, when the panel can be used.
  useEffect(() => {
    if (canUse) void loadPageConversation(pageId);
  }, [pageId, canUse]);

  const suggestions = useMemo(
    () => suggestionsFor({ hasSelection: selectedNodeId !== null, pageIsEmpty, t }),
    [selectedNodeId, pageIsEmpty, t],
  );
  const scopeLabel = selectedType
    ? t("composer.scopeSelected", { type: selectedType })
    : t("composer.scopeWhole");

  const handleSend = (text: string, images: AiImage[]) => {
    void sendPageRequest({ projectId, pageId, text, images });
  };

  return (
    <Stack gap="sm" h="100%" p="md" style={{ minHeight: 0 }}>
      <Group justify="space-between" wrap="nowrap">
        <Text fw={600} size="sm">
          {t("panel.title")}
        </Text>
        <Group gap="xs" wrap="nowrap">
          {usage.data && (
            <Text size="xs" c="dimmed" aria-label={t("panel.usageLabel")}>
              {t("panel.usage", { used: usage.data.used, limit: usage.data.limit })}
            </Text>
          )}
          {canUse && (
            <Button
              variant="subtle"
              size="compact-xs"
              disabled={conversation.running || conversation.entries.length === 0}
              onClick={() => clearPageConversation(pageId)}
            >
              {t("panel.clear")}
            </Button>
          )}
        </Group>
      </Group>

      {!canUse ? (
        <AiSignInCta localProject={localProject} />
      ) : (
        <>
          <ScrollArea style={{ flex: 1, minHeight: 0 }} type="auto" offsetScrollbars>
            <Box pr="xs">
              <AiEntries
                entries={conversation.entries}
                running={conversation.running}
                canUndoStep={(stepId) => canUndoPageStep(pageId, stepId)}
                onUndoStep={(stepId) => undoPageStep(pageId, stepId)}
              />
            </Box>
          </ScrollArea>
          <AiComposer
            running={conversation.running}
            suggestions={suggestions}
            scopeLabel={scopeLabel}
            focusRequest={focusRequest}
            remaining={remainingOf(usage.data)}
            onSend={handleSend}
            onStop={() => stopRequest(pageId)}
          />
        </>
      )}
    </Stack>
  );
}
