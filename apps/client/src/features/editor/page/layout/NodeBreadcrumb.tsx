/**
 * The path of the selected node, from the page down to it, at the bottom left of the canvas. Each
 * step selects that node.
 */

import { Box, Button, Paper } from "@mantine/core";
import { IconChevronRight } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PageNode } from "@shared/schemas";
import { nodeName, pathTo } from "../editing/tree-nav";

export interface NodeBreadcrumbProps {
  nodes: PageNode[];
  selectedNodeId: string | null;
  onSelect: (nodeId: string) => void;
}

export function NodeBreadcrumb({ nodes, selectedNodeId, onSelect }: NodeBreadcrumbProps) {
  const { t } = useTranslation("editor");
  if (!selectedNodeId) return null;
  const path = pathTo(nodes, selectedNodeId);
  if (path.length === 0) return null;

  return (
    <Box
      component="nav"
      aria-label={t("stage.breadcrumb")}
      style={{
        position: "absolute",
        left: 12,
        bottom: 12,
        zIndex: 8,
        maxWidth: "calc(100% - 340px)",
      }}
    >
      <Paper shadow="sm" radius="md" withBorder px={4} py={2}>
        <ol
          style={{
            display: "flex",
            alignItems: "center",
            gap: 2,
            margin: 0,
            padding: 0,
            listStyle: "none",
            overflow: "hidden",
          }}
        >
          {path.map((node, index) => {
            const last = index === path.length - 1;
            return (
              <li key={node.id} style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
                <Button
                  size="compact-xs"
                  variant={last ? "light" : "subtle"}
                  color={last ? "blue" : "gray"}
                  aria-current={last ? "location" : undefined}
                  onClick={() => onSelect(node.id)}
                  styles={{ label: { overflow: "hidden", textOverflow: "ellipsis" } }}
                >
                  {nodeName(node)}
                </Button>
                {!last && <IconChevronRight size={12} aria-hidden style={{ flexShrink: 0 }} />}
              </li>
            );
          })}
        </ol>
      </Paper>
    </Box>
  );
}
