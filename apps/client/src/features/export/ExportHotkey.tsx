import { useHotkeys } from "@mantine/hooks";
import { openExportDialog } from "./openExportDialog";
import { toExportTarget, type ExportMountProps } from "./types";

/**
 * Registers Mod+E (Cmd+E on macOS, Ctrl+E elsewhere) to open the export dialog. Renders nothing.
 * Mount it where it lives as long as the editor, for example next to the editor's menu button.
 */
export function ExportHotkey(props: ExportMountProps) {
  useHotkeys(
    [
      [
        "mod+e",
        (event) => {
          event.preventDefault();
          openExportDialog(toExportTarget(props));
        },
      ],
    ],
    // Fire from any element, as the theme editor's shortcuts do: Mod+E means nothing to a field.
    [],
    true,
  );
  return null;
}
