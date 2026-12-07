/**
 * The empty page: a large prompt box over the canvas. Sending from it opens the AI tab and starts
 * the first run. It renders nothing once the page has elements.
 */

import { Box, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useAiConversationStore } from "../store/ai-conversation-store";
import { sendPageRequest, stopRequest } from "../ai-session";
import { remainingOf, useAiUsage } from "../hooks/use-ai-usage";
import { AiComposer } from "./AiComposer";
import { AiSignInCta } from "./AiSignInCta";
import { suggestionsFor } from "./suggestions";
import type { AiImage } from "../run/user-message";

export function AiEmptyPrompt({
  projectId,
  pageId,
  localProject,
}: {
  projectId: string;
  pageId: string;
  localProject: boolean;
}) {
  const { t } = useTranslation("ai");
  const { isAuthenticated } = useGuestMode();
  const isEmpty = usePageEditorStore((state) => state.nodesJson.length === 0);
  const running = useAiConversationStore((state) => state.conversations[pageId]?.running ?? false);
  const setTab = useAiConversationStore((state) => state.setPanelTab);
  const canUse = isAuthenticated && !localProject;
  const usage = useAiUsage(canUse);

  if (!isEmpty) return null;

  const send = (text: string, images: AiImage[]) => {
    setTab("ai");
    void sendPageRequest({ projectId, pageId, text, images });
  };

  return (
    <Box
      pos="absolute"
      inset={0}
      p="md"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <Paper
        shadow="md"
        radius="lg"
        p="xl"
        withBorder
        maw={640}
        w="100%"
        style={{ pointerEvents: "auto" }}
      >
        <Stack gap="md">
          <Title order={3}>{t("empty.title")}</Title>
          <Text c="dimmed" size="sm">
            {t("empty.body")}
          </Text>
          {canUse ? (
            <AiComposer
              large
              running={running}
              suggestions={suggestionsFor({ hasSelection: false, pageIsEmpty: true, t })}
              scopeLabel={t("composer.scopeWhole")}
              focusRequest={0}
              remaining={remainingOf(usage.data)}
              onSend={send}
              onStop={() => stopRequest(pageId)}
            />
          ) : (
            <AiSignInCta localProject={localProject} />
          )}
        </Stack>
      </Paper>
    </Box>
  );
}
