import { Center, Loader } from "@mantine/core";
import { modals } from "@mantine/modals";
import i18n from "i18next";
import { lazy, Suspense } from "react";
import type { ExportTarget } from "./types";

// Lazy: the code generator and the dialog load when someone exports, not with the editors.
const ExportDialog = lazy(() =>
  import("./components/ExportDialog").then((module) => ({ default: module.ExportDialog })),
);

export const EXPORT_MODAL_ID = "export-dialog";

/**
 * Opens the export dialog in the app's modal host, so it outlives the menu or hotkey that opened
 * it. Opening it again while it is open does nothing.
 *
 * The dialog fits the viewport at any height: the modal is as tall as the window allows and the
 * content scrolls inside it, so the install command at the bottom is always reachable.
 */
export function openExportDialog(target: ExportTarget): void {
  modals.open({
    modalId: EXPORT_MODAL_ID,
    title: i18n.t("export:title"),
    children: (
      <Suspense
        fallback={
          <Center py="xl">
            <Loader size="sm" />
          </Center>
        }
      >
        <ExportDialog target={target} />
      </Suspense>
    ),
    size: "xl",
    centered: true,
    styles: {
      content: {
        display: "flex",
        flexDirection: "column",
        maxHeight: "calc(100dvh - 32px)",
      },
      body: {
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 0,
        overflow: "hidden",
      },
    },
  });
}
