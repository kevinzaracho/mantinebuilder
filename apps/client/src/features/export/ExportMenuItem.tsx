import { MenuItem, Text } from "@mantine/core";
import { useOs } from "@mantine/hooks";
import { IconFileExport } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { openExportDialog } from "./openExportDialog";
import { toExportTarget, type ExportMountProps } from "./types";

/**
 * "Export code" entry for an app menu. Render it inside a `<MenuDropdown>`. The editors also
 * mount `ExportHotkey`, so the entry shows the shortcut there.
 */
export function ExportMenuItem(props: ExportMountProps) {
  const { t } = useTranslation("export");
  const os = useOs();
  const hasHotkey = props.kind !== "project";

  return (
    <MenuItem
      leftSection={<IconFileExport size="1rem" />}
      rightSection={
        hasHotkey ? (
          <Text size="xs" c="dimmed">
            {os === "macos" ? "⌘E" : "Ctrl+E"}
          </Text>
        ) : undefined
      }
      onClick={() => openExportDialog(toExportTarget(props))}
    >
      {t("menuItem")}
    </MenuItem>
  );
}
