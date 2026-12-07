/**
 * The right-click menu of the canvas. On a node it copies, duplicates, wraps, moves and deletes
 * it, selects its parent, or asks the AI about it. On the empty canvas it offers paste only.
 * Viewers see the actions that do not change the page.
 *
 * The menu only reports what the user picked (onAction); the canvas performs it.
 */

import { Box, Menu, Text } from "@mantine/core";
import {
  IconArrowBackUp,
  IconCopy,
  IconSparkles,
  IconTrash,
  IconClipboard,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { ContextMenuState } from "./canvas-view-store";
import { shortcutLabel } from "../editing/keyboard-map";
import { WRAPPER_TYPES, type WrapperType } from "../editing/commands";

export type ContextAction =
  | "copy"
  | "paste"
  | "duplicate"
  | "delete"
  | `wrap:${WrapperType}`
  | "moveUp"
  | "moveDown"
  | "selectParent"
  | "askAi";

const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform);

export interface NodeContextMenuProps {
  menu: ContextMenuState;
  /** Whether the node the menu was opened on has a parent to select */
  canSelectParent: boolean;
  readOnly: boolean;
  onAction: (action: ContextAction) => void;
  onClose: () => void;
}

export function NodeContextMenu({
  menu,
  canSelectParent,
  readOnly,
  onAction,
  onClose,
}: NodeContextMenuProps) {
  const { t } = useTranslation("editor");
  const onNode = menu.nodeId !== null;
  const pick = (action: ContextAction) => () => onAction(action);

  return (
    <Menu opened withinPortal position="bottom-start" shadow="md" offset={0} onClose={onClose}>
      <Menu.Target>
        <Box
          aria-hidden
          data-testid="context-menu-anchor"
          style={{ position: "absolute", left: menu.x, top: menu.y, width: 1, height: 1 }}
        />
      </Menu.Target>
      <Menu.Dropdown aria-label={t("stage.context.label")}>
        {onNode && (
          <Menu.Item
            leftSection={<IconCopy size={14} aria-hidden />}
            rightSection={shortcut({ mod: true, key: "C" })}
            onClick={pick("copy")}
          >
            {t("stage.context.copy")}
          </Menu.Item>
        )}
        {!readOnly && (
          <Menu.Item
            leftSection={<IconClipboard size={14} aria-hidden />}
            rightSection={shortcut({ mod: true, key: "V" })}
            onClick={pick("paste")}
          >
            {t("stage.context.paste")}
          </Menu.Item>
        )}
        {onNode && !readOnly && (
          <>
            <Menu.Item
              leftSection={<IconCopy size={14} aria-hidden />}
              rightSection={shortcut({ mod: true, key: "D" })}
              onClick={pick("duplicate")}
            >
              {t("stage.context.duplicate")}
            </Menu.Item>
            <Menu.Item
              color="red"
              leftSection={<IconTrash size={14} aria-hidden />}
              rightSection={shortcut({ key: "Delete" })}
              onClick={pick("delete")}
            >
              {t("stage.context.delete")}
            </Menu.Item>
            <Menu.Divider />
            <Menu.Label>{t("stage.context.wrapIn")}</Menu.Label>
            {WRAPPER_TYPES.map((type) => (
              <Menu.Item key={type} onClick={pick(`wrap:${type}`)}>
                {t(`stage.context.wrap.${type}`)}
              </Menu.Item>
            ))}
            <Menu.Divider />
            <Menu.Item rightSection={shortcut({ alt: true, key: "↑" })} onClick={pick("moveUp")}>
              {t("stage.context.moveUp")}
            </Menu.Item>
            <Menu.Item rightSection={shortcut({ alt: true, key: "↓" })} onClick={pick("moveDown")}>
              {t("stage.context.moveDown")}
            </Menu.Item>
          </>
        )}
        {onNode && canSelectParent && (
          <Menu.Item
            leftSection={<IconArrowBackUp size={14} aria-hidden />}
            rightSection={shortcut({ key: "←" })}
            onClick={pick("selectParent")}
          >
            {t("stage.context.selectParent")}
          </Menu.Item>
        )}
        {onNode && !readOnly && (
          <>
            <Menu.Divider />
            <Menu.Item leftSection={<IconSparkles size={14} aria-hidden />} onClick={pick("askAi")}>
              {t("stage.context.askAi")}
            </Menu.Item>
          </>
        )}
        {!onNode && readOnly && (
          <Text size="xs" c="dimmed" px="sm" py={4}>
            {t("stage.readOnly")}
          </Text>
        )}
      </Menu.Dropdown>
    </Menu>
  );
}

function shortcut(keys: { mod?: boolean; shift?: boolean; alt?: boolean; key: string }) {
  return (
    <Text size="xs" c="dimmed" component="span">
      {shortcutLabel(keys, MAC)}
    </Text>
  );
}
