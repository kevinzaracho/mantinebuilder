import { Button, Code, Group, Stack, VisuallyHidden } from "@mantine/core";
import { IconCheck, IconCopy, IconDownload } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useCopy } from "../hooks/useCopy";
import { downloadText } from "../lib/browser";
import { fileNameOf } from "../lib/code";
import { DependenciesList } from "./DependenciesList";
import { ExportCodeView, languageOfPath } from "./ExportCodeView";

export interface ExportCodePanelProps {
  /** Path of the generated file in a project, for example `src/pages/Home.tsx`. */
  path: string;
  code: string;
  dependencies: Readonly<Record<string, string>>;
}

/** One generated file: its name, copy and download buttons, the code and its dependencies. */
export function ExportCodePanel({ path, code, dependencies }: ExportCodePanelProps) {
  const { t } = useTranslation("export");
  const { copied, copy } = useCopy();
  const fileName = fileNameOf(path);

  return (
    <Stack gap="sm">
      {/* The file name and its actions stay in view while the code scrolls under them */}
      <Group
        justify="space-between"
        gap="xs"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 1,
          paddingBlock: 4,
          backgroundColor: "var(--mantine-color-body)",
        }}
      >
        <Code>{path}</Code>
        <Group gap="xs">
          <Button
            variant="default"
            size="xs"
            leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
            onClick={() => void copy(code)}
          >
            {copied ? t("copied") : t("copy")}
          </Button>
          <Button
            variant="default"
            size="xs"
            leftSection={<IconDownload size={14} />}
            aria-label={t("downloadFile", { name: fileName })}
            onClick={() => downloadText(fileName, code)}
          >
            {t("download")}
          </Button>
        </Group>
      </Group>
      <VisuallyHidden component="output">{copied ? t("copiedAnnouncement") : ""}</VisuallyHidden>
      <ExportCodeView code={code} language={languageOfPath(path)} />
      <DependenciesList dependencies={dependencies} />
    </Stack>
  );
}
