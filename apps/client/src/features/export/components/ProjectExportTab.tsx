import { Alert, Button, Group, ScrollAreaAutosize, Skeleton, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconAlertCircle, IconExternalLink, IconFileZip } from "@tabler/icons-react";
import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useProjectExport } from "../hooks/useProjectExport";
import { downloadBlob } from "../lib/browser";
import {
  buildProjectZip,
  projectArchiveName,
  STACKBLITZ_OPEN_FILE,
  toStackblitzProject,
} from "../lib/project";
import { loadStackblitz, type StackblitzSdk } from "../lib/stackblitz";
import type { ExportTarget } from "../types";

const encoder = new TextEncoder();

function formatSize(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

export function ProjectExportTab({ target }: { target: ExportTarget }) {
  const { t } = useTranslation("export");
  const state = useProjectExport(target, true);
  const sdk = useRef<StackblitzSdk | null>(null);

  // Load the SDK before the click: a new tab opened after an await can be blocked as a popup.
  useEffect(() => {
    let active = true;
    loadStackblitz()
      .then((loaded) => {
        if (active) sdk.current = loaded;
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const files = state.status === "ready" ? state.files : undefined;
  const rows = useMemo(
    () =>
      files === undefined
        ? []
        : Object.entries(files).map(([path, code]) => ({
            path,
            size: encoder.encode(code).length,
          })),
    [files],
  );

  const handleZip = () => {
    if (state.status !== "ready") return;
    try {
      downloadBlob(projectArchiveName(state.snapshot.name), buildProjectZip(state.files));
    } catch {
      notifications.show({ color: "red", message: t("zipFailed") });
    }
  };

  const handleStackblitz = async () => {
    if (state.status !== "ready") return;
    const project = toStackblitzProject(state.snapshot.name, t("projectDescription"), state.files);
    try {
      // With the SDK already loaded this runs inside the click, so the new tab is allowed.
      const loaded = sdk.current ?? (await loadStackblitz());
      loaded.openProject(project, { openFile: STACKBLITZ_OPEN_FILE, newWindow: true });
    } catch {
      notifications.show({ color: "red", message: t("stackblitzFailed") });
    }
  };

  const ready = state.status === "ready";

  return (
    <Stack gap="sm">
      <Text size="sm" c="dimmed">
        {t("projectIntro")}
      </Text>

      {state.status === "error" ? (
        <Alert color="red" icon={<IconAlertCircle size={16} />}>
          {t("loadError")}
        </Alert>
      ) : state.status === "ready" ? (
        <Text fw={500} size="sm">
          {t("projectSummary", {
            count: state.snapshot.pages.length,
            theme: state.snapshot.themeName ?? t("noThemeName"),
          })}
        </Text>
      ) : (
        <Skeleton height={20} width="60%" aria-label={t("preparing")} />
      )}

      <Group gap="xs">
        <Button leftSection={<IconFileZip size={16} />} disabled={!ready} onClick={handleZip}>
          {t("downloadZip")}
        </Button>
        <Button
          variant="default"
          leftSection={<IconExternalLink size={16} />}
          disabled={!ready}
          onClick={() => void handleStackblitz()}
        >
          {t("openStackblitz")}
        </Button>
      </Group>
      <Text size="xs" c="dimmed">
        {t("stackblitzHint")}
      </Text>

      {rows.length > 0 && (
        <Stack gap={4} data-testid="export-project-files">
          <Text fw={600} size="sm">
            {t("projectFiles")}
          </Text>
          <ScrollAreaAutosize mah={220} type="auto">
            <Stack gap={2}>
              {rows.map((row) => (
                <Group key={row.path} justify="space-between" gap="xs" wrap="nowrap">
                  <Text size="xs" ff="monospace">
                    {row.path}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {formatSize(row.size)}
                  </Text>
                </Group>
              ))}
            </Stack>
          </ScrollAreaAutosize>
        </Stack>
      )}
    </Stack>
  );
}
