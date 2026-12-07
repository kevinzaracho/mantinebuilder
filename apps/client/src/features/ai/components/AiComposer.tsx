import {
  ActionIcon,
  Button,
  FileButton,
  Group,
  Image,
  Stack,
  Text,
  Textarea,
  Tooltip,
} from "@mantine/core";
import { IconPhoto, IconPlayerStop, IconSend, IconX } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AI_MAX_IMAGES } from "../ai-config";
import { AI_IMAGE_ACCEPT, prepareImage } from "../run/image-prep";
import type { AiImage } from "../run/user-message";
import { detectShortcutPlatform, shortcutLabels } from "@features/shortcuts/format";

interface Attachment {
  id: string;
  image: AiImage;
}

export interface AiComposerProps {
  running: boolean;
  /** Ideas shown as chips under the box. Clicking one fills the box. */
  suggestions: string[];
  /** Says what the request is about, for example "Whole page" or the selected element. */
  scopeLabel: string;
  /** Bumped by the parent to move focus into the box (Mod+K). */
  focusRequest: number;
  /** Requests left today (the plan's daily quota). Null when unknown. At 0, Send is disabled. */
  remaining?: number | null | undefined;
  onSend(text: string, images: AiImage[]): void;
  onStop(): void;
  /** Larger box with more room, used on the empty page. */
  large?: boolean;
}

export function AiComposer({
  running,
  suggestions,
  scopeLabel,
  focusRequest,
  remaining = null,
  onSend,
  onStop,
  large = false,
}: AiComposerProps) {
  const { t } = useTranslation("ai");
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // "⌘" on a Mac and "Ctrl" elsewhere: the hint names only the key the person presses
  const sendKey = shortcutLabels("mod", detectShortcutPlatform())[0] ?? "Ctrl";
  const quotaReached = remaining === 0;

  useEffect(() => {
    if (focusRequest > 0) textareaRef.current?.focus();
  }, [focusRequest]);

  const canSend = !running && !quotaReached && (text.trim().length > 0 || attachments.length > 0);

  const send = () => {
    if (!canSend) return;
    onSend(
      text,
      attachments.map((attachment) => attachment.image),
    );
    setText("");
    setAttachments([]);
  };

  const addFiles = async (files: File[]) => {
    setAttachError(null);
    const room = AI_MAX_IMAGES - attachments.length;
    const next: Attachment[] = [];
    for (const file of files.slice(0, Math.max(room, 0))) {
      try {
        next.push({ id: crypto.randomUUID(), image: await prepareImage(file) });
      } catch {
        setAttachError(t("composer.attachFailed"));
      }
    }
    if (files.length > Math.max(room, 0)) {
      setAttachError(t("composer.attachLimit", { count: AI_MAX_IMAGES }));
    }
    setAttachments((current) => [...current, ...next]);
  };

  return (
    <Stack gap="xs">
      {attachments.length > 0 && (
        <Group gap="xs" aria-label={t("composer.attachments")}>
          {attachments.map((attachment) => (
            <Group key={attachment.id} gap={4} wrap="nowrap" pos="relative">
              <Image
                src={`data:${attachment.image.mediaType};base64,${attachment.image.data}`}
                alt={t("composer.attachedImage")}
                w={48}
                h={48}
                fit="cover"
                radius="sm"
              />
              <Tooltip label={t("composer.removeImage")}>
                <ActionIcon
                  size="xs"
                  variant="filled"
                  color="gray"
                  aria-label={t("composer.removeImage")}
                  onClick={() =>
                    setAttachments((current) => current.filter((item) => item.id !== attachment.id))
                  }
                >
                  <IconX size={12} />
                </ActionIcon>
              </Tooltip>
            </Group>
          ))}
        </Group>
      )}
      {attachError && (
        <Text size="xs" c="red" role="alert">
          {attachError}
        </Text>
      )}
      <Textarea
        ref={textareaRef}
        label={t("composer.label")}
        placeholder={t("composer.placeholder", { send: sendKey })}
        description={scopeLabel}
        autosize
        minRows={large ? 4 : 2}
        maxRows={large ? 10 : 6}
        value={text}
        disabled={running}
        onChange={(event) => setText(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            send();
          }
        }}
      />
      <Group justify="space-between" wrap="nowrap">
        <FileButton
          accept={AI_IMAGE_ACCEPT}
          multiple
          disabled={running || attachments.length >= AI_MAX_IMAGES}
          onChange={(files) => void addFiles(files)}
        >
          {(props) => (
            <Tooltip label={t("composer.attach")}>
              <ActionIcon {...props} variant="subtle" size="lg" aria-label={t("composer.attach")}>
                <IconPhoto size={18} />
              </ActionIcon>
            </Tooltip>
          )}
        </FileButton>
        {running ? (
          <Button
            color="red"
            variant="light"
            leftSection={<IconPlayerStop size={16} />}
            onClick={onStop}
          >
            {t("composer.stop")}
          </Button>
        ) : (
          <Button leftSection={<IconSend size={16} />} disabled={!canSend} onClick={send}>
            {t("composer.send")}
          </Button>
        )}
      </Group>
      {remaining !== null && (
        <Text size="xs" c={quotaReached ? "red" : "dimmed"}>
          {quotaReached
            ? t("composer.quotaReached")
            : t("composer.remaining", { count: remaining })}
        </Text>
      )}
      {!running && suggestions.length > 0 && (
        <Group gap={6} aria-label={t("composer.ideas")}>
          {suggestions.map((suggestion) => (
            <Button
              key={suggestion}
              size="compact-xs"
              variant="default"
              radius="xl"
              onClick={() => setText(suggestion)}
            >
              {suggestion}
            </Button>
          ))}
        </Group>
      )}
    </Stack>
  );
}
