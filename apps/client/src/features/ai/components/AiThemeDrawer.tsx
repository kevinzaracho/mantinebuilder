/**
 * "Generate with AI" for the theme editor. Claude works on a draft: the drawer previews it (Before /
 * After uses the editor's own preview), then Apply commits it as one undo step.
 */

import { useState } from "react";
import {
  Alert,
  Button,
  ColorInput,
  Drawer,
  FileButton,
  Group,
  SegmentedControl,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconCheck, IconSparkles, IconPhoto } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { MantineThemeOverride } from "@shared/schemas";
import { useThemeEditorStore } from "@features/editor/theme/store/themeEditorStore";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { AI_MAX_IMAGES } from "../ai-config";
import { generateThemeDraft, type DraftRun } from "../ai-session";
import { commitThemeDraft } from "../run/editor-environments";
import { AI_IMAGE_ACCEPT, prepareImage } from "../run/image-prep";
import type { AiImage } from "../run/user-message";
import { AiSignInCta } from "./AiSignInCta";

export function AiThemeButton({
  projectId,
  localProject,
}: {
  projectId: string;
  localProject: boolean;
}) {
  const { t } = useTranslation("ai");
  const [opened, setOpened] = useState(false);
  const close = () => {
    useThemeEditorStore.getState().clearPreviewOverrides();
    setOpened(false);
  };
  return (
    <>
      <Button
        variant="light"
        fullWidth
        leftSection={<IconSparkles size={16} />}
        onClick={() => setOpened(true)}
      >
        {t("theme.button")}
      </Button>
      <Drawer opened={opened} onClose={close} position="right" size="md" title={t("theme.title")}>
        <ThemeDrawerBody projectId={projectId} localProject={localProject} onDone={close} />
      </Drawer>
    </>
  );
}

function ThemeDrawerBody({
  projectId,
  localProject,
  onDone,
}: {
  projectId: string;
  localProject: boolean;
  onDone(): void;
}) {
  const { t } = useTranslation("ai");
  const { isAuthenticated } = useGuestMode();
  const canUse = isAuthenticated && !localProject;
  const [prompt, setPrompt] = useState("");
  const [brandColor, setBrandColor] = useState("");
  const [images, setImages] = useState<AiImage[]>([]);
  const [running, setRunning] = useState(false);
  const [controller, setController] = useState<AbortController | null>(null);
  const [steps, setSteps] = useState<DraftRun["steps"]>([]);
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  const [view, setView] = useState<"after" | "before">("after");
  const [failure, setFailure] = useState<string | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);

  const generate = async () => {
    const abort = new AbortController();
    setController(abort);
    setRunning(true);
    setSteps([]);
    setFailure(null);
    setDraft(null);
    try {
      const current = (useThemeEditorStore.getState().themeData ?? {}) as Record<string, unknown>;
      const run = await generateThemeDraft({
        projectId,
        feature: "editor.theme",
        themeJson: current,
        text: prompt,
        images,
        brandColor: brandColor || undefined,
        signal: abort.signal,
        onStep: (step) => setSteps((list) => [...list, step]),
      });
      setDraft(run.json);
      setView("after");
      useThemeEditorStore.getState().setPreviewOverrides(run.json as Partial<MantineThemeOverride>);
      if (run.failure) setFailure(t(run.failure.key, run.failure.values));
    } catch {
      setFailure(t("error.generic"));
    } finally {
      setRunning(false);
      setController(null);
    }
  };

  const showView = (next: "after" | "before") => {
    setView(next);
    const store = useThemeEditorStore.getState();
    if (next === "after" && draft) {
      store.setPreviewOverrides(draft as Partial<MantineThemeOverride>);
    } else {
      store.clearPreviewOverrides();
    }
  };

  const apply = () => {
    if (!draft) return;
    commitThemeDraft(draft);
    notifications.show({
      title: t("theme.appliedTitle"),
      message: t("theme.applied"),
      color: "green",
    });
    setDraft(null);
    onDone();
  };

  const discard = () => {
    useThemeEditorStore.getState().clearPreviewOverrides();
    setDraft(null);
    setSteps([]);
    setFailure(null);
  };

  if (!canUse) {
    return <AiSignInCta localProject={localProject} />;
  }

  return (
    <Stack gap="md">
      <Text size="sm" c="dimmed">
        {t("theme.intro")}
      </Text>
      <Textarea
        label={t("theme.prompt")}
        placeholder={t("theme.promptPlaceholder")}
        autosize
        minRows={3}
        maxRows={8}
        value={prompt}
        disabled={running}
        onChange={(event) => setPrompt(event.currentTarget.value)}
      />
      <Group grow align="flex-end" wrap="nowrap">
        <ColorInput
          label={t("theme.brandColor")}
          placeholder={t("theme.brandColorPlaceholder")}
          format="hex"
          value={brandColor}
          disabled={running}
          onChange={setBrandColor}
          withPicker
          swatches={[]}
        />
        <FileButton
          accept={AI_IMAGE_ACCEPT}
          multiple
          disabled={running || images.length >= AI_MAX_IMAGES}
          onChange={async (files) => {
            setAttachError(null);
            const next: AiImage[] = [];
            for (const file of files.slice(0, AI_MAX_IMAGES - images.length)) {
              try {
                next.push(await prepareImage(file));
              } catch {
                setAttachError(t("composer.attachFailed"));
              }
            }
            setImages((current) => [...current, ...next]);
          }}
        >
          {(props) => (
            <Button {...props} variant="default" leftSection={<IconPhoto size={16} />}>
              {images.length > 0
                ? t("theme.imagesAttached", { count: images.length })
                : t("theme.attachLogo")}
            </Button>
          )}
        </FileButton>
      </Group>
      {attachError && (
        <Text size="xs" c="red" role="alert">
          {attachError}
        </Text>
      )}
      <Group justify="flex-end">
        {running ? (
          <Button color="red" variant="light" onClick={() => controller?.abort()}>
            {t("composer.stop")}
          </Button>
        ) : (
          <Button
            leftSection={<IconSparkles size={16} />}
            disabled={prompt.trim().length === 0}
            onClick={() => void generate()}
          >
            {t("theme.generate")}
          </Button>
        )}
      </Group>

      {steps.length > 0 && (
        <Stack gap={4} aria-live="polite">
          {steps.map((step) => (
            <Group key={step.id} gap={6} wrap="nowrap">
              <IconCheck size={14} aria-hidden />
              <Text size="sm">{t(step.text.key, step.text.values)}</Text>
            </Group>
          ))}
        </Stack>
      )}

      {failure && (
        <Alert color="red" variant="light" role="alert">
          {failure}
        </Alert>
      )}

      {draft && (
        <Stack gap="sm">
          <SegmentedControl
            fullWidth
            value={view}
            onChange={(value) => showView(value === "before" ? "before" : "after")}
            aria-label={t("theme.previewToggle")}
            data={[
              { label: t("theme.before"), value: "before" },
              { label: t("theme.after"), value: "after" },
            ]}
          />
          <Group justify="space-between">
            <Button variant="default" onClick={discard}>
              {t("theme.discard")}
            </Button>
            <Button onClick={apply}>{t("theme.apply")}</Button>
          </Group>
          <Text size="xs" c="dimmed">
            {t("theme.applyHint")}
          </Text>
        </Stack>
      )}
    </Stack>
  );
}
