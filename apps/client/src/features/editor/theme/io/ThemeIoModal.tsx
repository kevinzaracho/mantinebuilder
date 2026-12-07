/**
 * Import and export for a theme: JSON and CSS variables out, JSON in (checked against the shared
 * schema before anything changes). Viewers can export but not import.
 */

import { useState } from "react";
import {
  Alert,
  Button,
  FileButton,
  Group,
  List,
  Modal,
  SegmentedControl,
  Stack,
  Tabs,
  Text,
  Textarea,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconCheck, IconCopy, IconDownload, IconUpload } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../hooks/useThemeEditorContext";
import { diffThemes } from "../lib/theme-diff";
import {
  parseThemeJson,
  serializeThemeJson,
  themeFileName,
  themeWithDefaults,
  type ThemeImportResult,
} from "../lib/theme-io";
import { themeToCssVariables } from "../lib/theme-css";
import { downloadTextFile } from "./download";

type ExportFormat = "json" | "css";

export function ThemeIoModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslation("themeEditor");
  const [tab, setTab] = useState<string | null>("export");

  return (
    <Modal opened={opened} onClose={onClose} title={t("io.title")} size="lg" centered>
      <Tabs value={tab} onChange={setTab} keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab value="export">{t("io.exportTab")}</Tabs.Tab>
          <Tabs.Tab value="import">{t("io.importTab")}</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="export" pt="md">
          <ExportPanel />
        </Tabs.Panel>

        <Tabs.Panel value="import" pt="md">
          <ImportPanel onDone={onClose} />
        </Tabs.Panel>
      </Tabs>
    </Modal>
  );
}

function ExportPanel() {
  const { t } = useTranslation("themeEditor");
  const { themeData, queryThemeEditor } = useThemeEditorContext();
  const [format, setFormat] = useState<ExportFormat>("json");

  const content =
    format === "json"
      ? serializeThemeJson(themeData)
      : themeToCssVariables(themeWithDefaults(themeData));
  const fileName = themeFileName(queryThemeEditor.data?.name ?? "theme", format);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      notifications.show({ message: t("io.copied"), color: "teal" });
    } catch {
      notifications.show({ message: t("io.copyFailed"), color: "red" });
    }
  };

  return (
    <Stack gap="sm">
      <SegmentedControl
        aria-label={t("io.formatLabel")}
        value={format}
        onChange={(value) => setFormat(value as ExportFormat)}
        data={[
          { label: t("io.formatJson"), value: "json" },
          { label: t("io.formatCss"), value: "css" },
        ]}
      />

      <Text size="sm" c="dimmed">
        {format === "json" ? t("io.jsonHint") : t("io.cssHint")}
      </Text>

      <Textarea
        readOnly
        aria-label={format === "json" ? t("io.formatJson") : t("io.formatCss")}
        value={content}
        rows={8}
        ff="monospace"
        styles={{ input: { fontSize: "var(--mantine-font-size-xs)" } }}
      />

      <Group>
        <Button leftSection={<IconCopy size={16} aria-hidden />} onClick={copy}>
          {t("io.copy")}
        </Button>
        <Button
          variant="default"
          leftSection={<IconDownload size={16} aria-hidden />}
          onClick={() =>
            downloadTextFile(fileName, content, format === "json" ? "application/json" : "text/css")
          }
        >
          {t("io.download")}
        </Button>
      </Group>
    </Stack>
  );
}

function ImportPanel({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation("themeEditor");
  const { themeData, readOnly, replaceTheme } = useThemeEditorContext();
  const [text, setText] = useState("");
  const [result, setResult] = useState<ThemeImportResult | null>(null);

  const loadFile = async (file: File | null) => {
    if (!file) return;
    setText(await file.text());
    setResult(null);
  };

  const check = () => setResult(parseThemeJson(text));

  const replace = () => {
    if (!result?.ok) return;
    replaceTheme(themeWithDefaults(result.theme));
    notifications.show({ message: t("io.replaced"), color: "teal" });
    onDone();
  };

  const changeCount = result?.ok
    ? diffThemes(themeData, themeWithDefaults(result.theme)).length
    : 0;

  return (
    <Stack gap="sm">
      {readOnly ? (
        <Alert color="gray" variant="light">
          {t("io.readOnlyImport")}
        </Alert>
      ) : null}

      <Group>
        <FileButton onChange={loadFile} accept="application/json,.json" disabled={readOnly}>
          {(props) => (
            <Button {...props} variant="default" leftSection={<IconUpload size={16} aria-hidden />}>
              {t("io.chooseFile")}
            </Button>
          )}
        </FileButton>
      </Group>

      <Textarea
        label={t("io.pasteLabel")}
        placeholder={t("io.pastePlaceholder")}
        value={text}
        disabled={readOnly}
        onChange={(event) => {
          setText(event.currentTarget.value);
          setResult(null);
        }}
        rows={6}
        ff="monospace"
      />

      <Group>
        <Button variant="default" onClick={check} disabled={readOnly || text.trim() === ""}>
          {t("io.check")}
        </Button>
        <Button
          leftSection={<IconCheck size={16} aria-hidden />}
          onClick={replace}
          disabled={readOnly || !result?.ok}
        >
          {t("io.replace")}
        </Button>
      </Group>

      {result?.ok ? (
        <Alert color="teal" variant="light">
          {t("io.validSummary", { count: changeCount })}
        </Alert>
      ) : null}

      {result && !result.ok ? (
        <Alert
          color="red"
          variant="light"
          role="alert"
          title={result.reason === "invalid-json" ? t("io.invalidJson") : t("io.invalidTheme")}
        >
          {result.reason === "invalid-theme" ? (
            <List size="sm">
              {result.issues.map((issue) => (
                <List.Item key={issue}>{issue}</List.Item>
              ))}
            </List>
          ) : null}
        </Alert>
      ) : null}
    </Stack>
  );
}
