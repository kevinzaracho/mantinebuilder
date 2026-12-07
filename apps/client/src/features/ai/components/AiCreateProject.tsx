/**
 * "Create with AI" on the start page: a button that opens a modal with one prompt. The modal lists
 * each stage (project, theme, plan, then one line per page) and opens the new project when it is
 * ready.
 */

import { useState } from "react";
import { Alert, Button, Group, Stack, Text, Textarea } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconCheck, IconSparkles } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import i18n from "i18next";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { createProjectWithAi, ProjectWithAiError, type ProjectStage } from "../project-session";
import {
  INITIAL_PROGRESS,
  pageLineStatus,
  reduceProgress,
  stageStatus,
  type LineStatus,
  type ProjectProgressState,
} from "./project-progress";

export function AiCreateProjectButton() {
  const { t } = useTranslation("ai");
  const { isGuestMode, isAuthenticated } = useGuestMode();
  // Guests have no account on the server, so AI projects are not available to them.
  if (isGuestMode || !isAuthenticated) return null;
  return (
    <Button
      variant="light"
      fullWidth
      leftSection={<IconSparkles size={16} />}
      onClick={() => openCreateProjectWithAi()}
    >
      {t("project.button")}
    </Button>
  );
}

/** Opens the modal; `initialPrompt` pre-fills the prompt (the start page's composer passes it). */
export function openCreateProjectWithAi(initialPrompt = "") {
  modals.open({
    modalId: "new-project-with-ai",
    title: i18n.t("ai:project.title"),
    size: "lg",
    children: <CreateProjectWithAiContent initialPrompt={initialPrompt} />,
  });
}

interface Created {
  projectId: string;
  pageIds: string[];
}

const FIXED_STAGES: ProjectStage[] = ["project", "theme", "plan"];

function CreateProjectWithAiContent({ initialPrompt = "" }: { initialPrompt?: string }) {
  const { t } = useTranslation("ai");
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState(initialPrompt);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<ProjectProgressState>(INITIAL_PROGRESS);
  const [error, setError] = useState<{ text: string; stopped: boolean } | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const [controller, setController] = useState<AbortController | null>(null);

  const start = async () => {
    const abort = new AbortController();
    setController(abort);
    setRunning(true);
    setError(null);
    setProgress(INITIAL_PROGRESS);
    try {
      const result = await createProjectWithAi({
        prompt,
        images: [],
        signal: abort.signal,
        onProgress: (event) => setProgress((state) => reduceProgress(state, event)),
      });
      setCreated({ projectId: result.projectId, pageIds: result.pageIds });
    } catch (caught) {
      if (caught instanceof ProjectWithAiError) {
        const stopped = caught.failure.key === "notice.stopped";
        setError({ text: t(caught.failure.key, caught.failure.values), stopped });
        if (caught.projectId) {
          setCreated({ projectId: caught.projectId, pageIds: caught.pageIds });
        }
      } else {
        setError({ text: t("error.generic"), stopped: false });
      }
    } finally {
      setRunning(false);
      setController(null);
    }
  };

  const open = () => {
    if (!created) return;
    modals.closeAll();
    const [firstPage] = created.pageIds;
    if (firstPage) {
      void navigate(`/project/${created.projectId}/page/${firstPage}`);
    } else {
      void navigate(`/project/${created.projectId}`);
    }
  };

  const showProgress = running || created !== null;
  const finished = progress.stage === "saved";

  return (
    <Stack gap="md">
      <Textarea
        label={t("project.prompt")}
        placeholder={t("project.promptPlaceholder")}
        autosize
        minRows={3}
        maxRows={8}
        value={prompt}
        disabled={running || created !== null}
        onChange={(event) => setPrompt(event.currentTarget.value)}
      />
      {showProgress && (
        <Stack gap={4} aria-live="polite">
          {FIXED_STAGES.map((stage) => (
            <StageLine
              key={stage}
              label={t(`project.stage.${stage}`)}
              status={finished ? "done" : stageStatus(stage, progress.stage)}
            />
          ))}
          {progress.pageNames.map((name, index) => (
            <StageLine
              key={`page-${index}`}
              label={t("project.page", { name })}
              status={pageLineStatus(progress, index)}
            />
          ))}
          {progress.lastStep && (
            <Text size="xs" c="dimmed" mt="xs">
              {t(progress.lastStep.key, progress.lastStep.values)}
            </Text>
          )}
        </Stack>
      )}
      {error && (
        <Alert color={error.stopped ? "gray" : "red"} variant="light" role="alert">
          {error.text}
        </Alert>
      )}
      <Group justify="flex-end">
        {running && (
          <Button color="red" variant="light" onClick={() => controller?.abort()}>
            {t("composer.stop")}
          </Button>
        )}
        {!running && created && <Button onClick={open}>{t("project.open")}</Button>}
        {!running && !created && (
          <Button
            leftSection={<IconSparkles size={16} />}
            disabled={prompt.trim().length === 0}
            onClick={() => void start()}
          >
            {t("project.start")}
          </Button>
        )}
      </Group>
    </Stack>
  );
}

function StageLine({ label, status }: { label: string; status: LineStatus }) {
  const active = status === "active";
  const done = status === "done";
  return (
    <Group gap={6} wrap="nowrap">
      {done ? (
        <IconCheck size={14} aria-hidden />
      ) : (
        <Text size="sm" c="dimmed" w={14} aria-hidden>
          {active ? "…" : "·"}
        </Text>
      )}
      <Text size="sm" c={active || done ? undefined : "dimmed"} fw={active ? 600 : undefined}>
        {label}
      </Text>
    </Group>
  );
}
