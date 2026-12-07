/**
 * The page editor's frame: the top bar across, then the left panel, the canvas and the right
 * panel. The side panels are resizable and collapse (their widths and state are kept). The canvas
 * is the main landmark; the panels are complementary landmarks with their own names.
 */

import type { ReactNode } from "react";
import { Box } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useEditorLayoutStore } from "./editor-layout-store";
import { Splitter } from "./Splitter";

export interface EditorFrameProps {
  topBar: ReactNode;
  leftPanel: ReactNode;
  canvas: ReactNode;
  rightPanel: ReactNode;
}

export function EditorFrame({ topBar, leftPanel, canvas, rightPanel }: EditorFrameProps) {
  const { t } = useTranslation("editor");
  const leftOpen = useEditorLayoutStore((s) => s.leftOpen);
  const rightOpen = useEditorLayoutStore((s) => s.rightOpen);
  const leftWidth = useEditorLayoutStore((s) => s.leftWidth);
  const rightWidth = useEditorLayoutStore((s) => s.rightWidth);
  const setLeftWidth = useEditorLayoutStore((s) => s.setLeftWidth);
  const setRightWidth = useEditorLayoutStore((s) => s.setRightWidth);

  return (
    <Box
      style={{
        height: "100dvh",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        backgroundColor: "var(--mantine-color-body)",
      }}
    >
      {topBar}

      <Box style={{ flex: 1, minHeight: 0, display: "flex" }}>
        {leftOpen && (
          <Box
            component="aside"
            aria-label={t("layout.leftPanel")}
            style={{
              position: "relative",
              width: leftWidth,
              flexShrink: 0,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              borderRight: "1px solid var(--mantine-color-default-border)",
              backgroundColor:
                "light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-7))",
            }}
          >
            {leftPanel}
            <Splitter side="left" width={leftWidth} onResize={setLeftWidth} />
          </Box>
        )}

        <Box
          component="main"
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            position: "relative",
          }}
        >
          {canvas}
        </Box>

        {rightOpen && (
          <Box
            component="aside"
            aria-label={t("layout.rightPanel")}
            style={{
              position: "relative",
              width: rightWidth,
              flexShrink: 0,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              borderLeft: "1px solid var(--mantine-color-default-border)",
              backgroundColor:
                "light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-7))",
            }}
          >
            {rightPanel}
            <Splitter side="right" width={rightWidth} onResize={setRightWidth} />
          </Box>
        )}
      </Box>
    </Box>
  );
}
