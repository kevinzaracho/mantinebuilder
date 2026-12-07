/**
 * Page Editor Inspector (Aside)
 *
 * Edits the selected node: a header (icon, name, docs link, options), a toolbar (search,
 * "Modified only", breakpoint switch) and the props sections. With no selection it shows the
 * canvas settings.
 *
 * Read-only users see everything, with the controls disabled and no options menu.
 */

import { getComponentIcon } from "@features/pages/component-icons";
import { AddComponentPopup } from "@features/pages/components/AddComponentPopup";
import { usePageEditorReadOnly } from "@features/pages/components/usePageEditorReadOnly";
import { createNodeWithDefaults } from "@features/pages/default-props";
import { findNodeById, usePageEditorStore } from "@features/pages/store/pageEditorStore";
import {
  ActionIcon,
  Anchor,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Menu,
  Paper,
  ScrollArea,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import type { PageNode } from "@shared/schemas";
import {
  IconArrowBarToDown,
  IconArrowBarToUp,
  IconArrowDown,
  IconArrowUp,
  IconChevronDown,
  IconCopy,
  IconDotsVertical,
  IconExternalLink,
  IconEye,
  IconEyeOff,
  IconLock,
  IconLockOpen,
  IconPencil,
  IconPhoto,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";
import { createElement, memo, useCallback, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { mantineDocsUrl } from "../inspector/docs";
import { BREAKPOINTS, type Breakpoint } from "../inspector/prop-model";
import { ColorPropControl } from "../controls";
import { PropsEditor, FIELDSET_RESET, type PropsFilters } from "./PageEditorInspectorProps";

/** Component icon, rendered from a component type. */
function ComponentIcon({ type, size }: { type: string; size: string }) {
  return createElement(getComponentIcon(type), { size });
}

interface NodeHeaderProps {
  node: PageNode;
  slotName?: string | null;
  readOnly: boolean;
  canMove: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isHidden: boolean;
  isLocked: boolean;
  onDelete: () => void;
  onAddChild: (type: string) => void;
  onUpdateLabel: (label: string) => void;
  onDuplicate: () => void;
  onToggleVisibility: () => void;
  onToggleLock: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onMoveToStart: () => void;
  onMoveToEnd: () => void;
}

/** Node header: icon, name, docs link and the options menu. */
function NodeHeader({
  node,
  slotName,
  readOnly,
  canMove,
  canMoveUp,
  canMoveDown,
  isHidden,
  isLocked,
  onDelete,
  onAddChild,
  onUpdateLabel,
  onDuplicate,
  onToggleVisibility,
  onToggleLock,
  onMoveUp,
  onMoveDown,
  onMoveToStart,
  onMoveToEnd,
}: NodeHeaderProps) {
  const { t } = useTranslation("editor");
  const { t: tPages } = useTranslation("pages");
  const [menuOpened, setMenuOpened] = useState(false);
  const docsUrl = mantineDocsUrl(node.type);
  const displayName = node.meta?.label || node.type;

  const handleOpenRename = useCallback(() => {
    setMenuOpened(false);
    let currentLabel = node.meta?.label ?? "";
    const modalId = `rename-node-inspector-${node.id}`;

    modals.open({
      modalId,
      title: t("renameComponent"),
      children: (
        <Stack gap="md">
          <TextInput
            label={t("label")}
            placeholder={t("enterLabel")}
            defaultValue={currentLabel}
            onChange={(event) => {
              currentLabel = event.currentTarget.value;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                onUpdateLabel(currentLabel.trim());
                modals.close(modalId);
              }
            }}
            data-autofocus
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => modals.close(modalId)}>
              {t("cancel")}
            </Button>
            <Button
              onClick={() => {
                onUpdateLabel(currentLabel.trim());
                modals.close(modalId);
              }}
            >
              {t("set")}
            </Button>
          </Group>
        </Stack>
      ),
    });
  }, [node.meta?.label, node.id, onUpdateLabel, t]);

  return (
    <Paper shadow="xs" p="md">
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <Group gap="xs" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
          <ThemeIcon size="lg" variant="light" color="gray" aria-hidden>
            <ComponentIcon type={node.type} size="1rem" />
          </ThemeIcon>

          <Box style={{ flex: 1, minWidth: 0 }}>
            <Stack gap={0}>
              {slotName ? (
                <Badge size="xs" variant="light" color="blue" mb={2}>
                  {slotName}
                </Badge>
              ) : null}
              <Text size="sm" fw={600} lineClamp={1} data-testid="inspector-title">
                {displayName}
              </Text>
              <Group gap={4} wrap="nowrap">
                <Text size="xs" c="dimmed" lineClamp={1}>
                  {node.type}
                </Text>
                {docsUrl ? (
                  <Tooltip label={t("inspector.docs")}>
                    <Anchor
                      href={docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      size="xs"
                      aria-label={t("inspector.docsLabel", { name: node.type })}
                      style={{ display: "inline-flex", lineHeight: 0 }}
                    >
                      <IconExternalLink size="0.75rem" />
                    </Anchor>
                  </Tooltip>
                ) : null}
              </Group>
            </Stack>
          </Box>
        </Group>

        <Group gap={4} wrap="nowrap">
          {isLocked ? (
            <Tooltip label={tPages("tree.locked")}>
              <ThemeIcon size="md" variant="subtle" color="blue" aria-label={tPages("tree.locked")}>
                <IconLock size="0.875rem" />
              </ThemeIcon>
            </Tooltip>
          ) : null}

          {readOnly ? null : (
            <>
              <Menu position="bottom-end" withinPortal opened={menuOpened} onChange={setMenuOpened}>
                <Menu.Target>
                  <Tooltip label={t("options")}>
                    <ActionIcon size="md" variant="subtle" aria-label={t("options")}>
                      <IconDotsVertical size="1rem" />
                    </ActionIcon>
                  </Tooltip>
                </Menu.Target>

                <Menu.Dropdown>
                  <Menu.Item
                    leftSection={<IconPencil size="0.875rem" />}
                    disabled={isLocked}
                    onClick={handleOpenRename}
                  >
                    {t("rename")}
                  </Menu.Item>

                  <Menu.Item
                    leftSection={
                      isHidden ? <IconEye size="0.875rem" /> : <IconEyeOff size="0.875rem" />
                    }
                    onClick={() => {
                      setMenuOpened(false);
                      onToggleVisibility();
                    }}
                  >
                    {isHidden ? tPages("showComponent") : tPages("hideComponent")}
                  </Menu.Item>

                  <Menu.Item
                    leftSection={
                      isLocked ? <IconLockOpen size="0.875rem" /> : <IconLock size="0.875rem" />
                    }
                    onClick={() => {
                      setMenuOpened(false);
                      onToggleLock();
                    }}
                  >
                    {isLocked ? tPages("tree.unlock") : tPages("tree.lock")}
                  </Menu.Item>

                  <Menu.Item
                    leftSection={<IconCopy size="0.875rem" />}
                    onClick={() => {
                      setMenuOpened(false);
                      onDuplicate();
                    }}
                  >
                    {tPages("duplicate")}
                  </Menu.Item>

                  {canMove && !isLocked ? (
                    <Menu position="left-start" trigger="hover" withinPortal>
                      <Menu.Target>
                        <Menu.Item
                          rightSection={
                            <IconChevronDown
                              size="0.75rem"
                              style={{ transform: "rotate(-90deg)" }}
                            />
                          }
                        >
                          {tPages("move")}
                        </Menu.Item>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item
                          leftSection={<IconArrowUp size="0.875rem" />}
                          onClick={() => {
                            setMenuOpened(false);
                            onMoveUp();
                          }}
                          disabled={!canMoveUp}
                        >
                          {tPages("moveUp")}
                        </Menu.Item>
                        <Menu.Item
                          leftSection={<IconArrowDown size="0.875rem" />}
                          onClick={() => {
                            setMenuOpened(false);
                            onMoveDown();
                          }}
                          disabled={!canMoveDown}
                        >
                          {tPages("moveDown")}
                        </Menu.Item>
                        <Menu.Divider />
                        <Menu.Item
                          leftSection={<IconArrowBarToUp size="0.875rem" />}
                          onClick={() => {
                            setMenuOpened(false);
                            onMoveToStart();
                          }}
                          disabled={!canMoveUp}
                        >
                          {tPages("moveToStart")}
                        </Menu.Item>
                        <Menu.Item
                          leftSection={<IconArrowBarToDown size="0.875rem" />}
                          onClick={() => {
                            setMenuOpened(false);
                            onMoveToEnd();
                          }}
                          disabled={!canMoveDown}
                        >
                          {tPages("moveToEnd")}
                        </Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  ) : null}

                  <Menu.Divider />

                  <Menu.Item
                    color="red"
                    leftSection={<IconTrash size="0.875rem" />}
                    disabled={isLocked}
                    onClick={() => {
                      modals.openConfirmModal({
                        title: t("deleteComponent"),
                        children: (
                          <Text size="sm">
                            {t("deleteComponentConfirm", { name: displayName })}
                          </Text>
                        ),
                        labels: { confirm: t("delete"), cancel: t("cancel") },
                        confirmProps: { color: "red" },
                        onConfirm: onDelete,
                      });
                    }}
                  >
                    {t("delete")}
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>

              {isLocked ? null : (
                <AddComponentPopup
                  onSelect={onAddChild}
                  tooltipLabel={t("addChildComponent")}
                  submenuPosition="left"
                />
              )}
            </>
          )}
        </Group>
      </Group>
    </Paper>
  );
}

/** Toolbar above the sections: search, "Modified only" and the breakpoint switch. */
function InspectorToolbar({
  filters,
  onChange,
}: {
  filters: PropsFilters;
  onChange: (next: PropsFilters) => void;
}) {
  const { t } = useTranslation("editor");

  return (
    <Stack gap="xs">
      <TextInput
        type="search"
        size="xs"
        aria-label={t("inspector.searchProps")}
        placeholder={t("inspector.searchProps")}
        leftSection={<IconSearch size="0.875rem" />}
        value={filters.query}
        onChange={(event) => onChange({ ...filters, query: event.currentTarget.value })}
      />

      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Switch
          size="xs"
          label={t("inspector.modifiedOnly")}
          checked={filters.modifiedOnly}
          onChange={(event) => onChange({ ...filters, modifiedOnly: event.currentTarget.checked })}
        />
      </Group>

      <SegmentedControl
        size="xs"
        fullWidth
        aria-label={t("inspector.breakpoint")}
        value={filters.breakpoint}
        onChange={(value) => onChange({ ...filters, breakpoint: value as Breakpoint })}
        data={BREAKPOINTS.map((breakpoint) => ({
          value: breakpoint,
          label: breakpoint === "base" ? t("inspector.base") : breakpoint,
        }))}
      />

      {filters.breakpoint !== "base" ? (
        <Text size="xs" c="dimmed" role="note">
          {t("inspector.breakpointHint", { breakpoint: filters.breakpoint })}
        </Text>
      ) : null}
    </Stack>
  );
}

/** Canvas settings, shown when no node is selected. */
function CanvasSettings({ readOnly }: { readOnly: boolean }) {
  const { t } = useTranslation("editor");
  const canvasSettings = usePageEditorStore((s) => s.canvasSettings);
  const updateCanvasSettings = usePageEditorStore((s) => s.updateCanvasSettings);

  const handleBackgroundChange = useCallback(
    (value: string | undefined) => {
      updateCanvasSettings({ backgroundColor: value || "body" });
    },
    [updateCanvasSettings],
  );

  return (
    <Paper shadow="xs" p="md">
      <Stack gap="sm">
        <Group gap="xs">
          <IconPhoto size="1rem" />
          <Text size="sm" fw={600}>
            {t("canvas")}
          </Text>
        </Group>
        <Box component="fieldset" disabled={readOnly} style={FIELDSET_RESET}>
          <ColorPropControl
            label={t("background")}
            value={
              canvasSettings.backgroundColor === "body" ? undefined : canvasSettings.backgroundColor
            }
            onChange={handleBackgroundChange}
            description={t("canvasBackgroundColor")}
          />
        </Box>
      </Stack>
    </Paper>
  );
}

/**
 * Main Inspector Component
 *
 * PERFORMANCE: Zustand selectors for granular reactivity; actions are stable references.
 */
export const PageEditorInspector = memo(function PageEditorInspector() {
  const { t } = useTranslation("editor");
  const readOnly = usePageEditorReadOnly();

  const selectedNodeId = usePageEditorStore((s) => s.selectedNodeId);
  const selectedNode = usePageEditorStore((s) =>
    s.selectedNodeId ? findNodeById(s.nodesJson, s.selectedNodeId) : null,
  );

  const addNode = usePageEditorStore((s) => s.addNode);
  const removeNode = usePageEditorStore((s) => s.removeNode);
  const updateNodeMeta = usePageEditorStore((s) => s.updateNodeMeta);
  const selectNode = usePageEditorStore((s) => s.selectNode);
  const duplicateNode = usePageEditorStore((s) => s.duplicateNode);
  const toggleNodeVisibility = usePageEditorStore((s) => s.toggleNodeVisibility);
  const getNodeIndex = usePageEditorStore((s) => s.getNodeIndex);
  const getNodeSiblings = usePageEditorStore((s) => s.getNodeSiblings);
  const getParentNode = usePageEditorStore((s) => s.getParentNode);
  const moveNode = usePageEditorStore((s) => s.moveNode);
  const getSlotInfo = usePageEditorStore((s) => s.getSlotInfo);

  const [filters, setFilters] = useState<PropsFilters>({
    query: "",
    modifiedOnly: false,
    breakpoint: "base",
  });

  const slotInfo = useMemo(
    () => (selectedNodeId ? getSlotInfo(selectedNodeId) : null),
    [getSlotInfo, selectedNodeId],
  );
  const nodeIndex = useMemo(
    () => (selectedNodeId ? getNodeIndex(selectedNodeId) : 0),
    [getNodeIndex, selectedNodeId],
  );
  const siblings = useMemo(
    () => (selectedNodeId ? getNodeSiblings(selectedNodeId) : []),
    [getNodeSiblings, selectedNodeId],
  );
  const canMoveUp = nodeIndex > 0;
  const canMoveDown = nodeIndex < siblings.length - 1;
  const canMove = siblings.length > 1;
  const isHidden = selectedNode?.meta?._hidden === true;
  const isLocked = selectedNode?.meta?.locked === true;

  const handleUpdateLabel = useCallback(
    (label: string) => {
      if (!selectedNodeId) return;
      updateNodeMeta(selectedNodeId, { label: label || undefined });
    },
    [updateNodeMeta, selectedNodeId],
  );

  const handleDelete = useCallback(() => {
    if (!selectedNodeId) return;
    removeNode(selectedNodeId);
    selectNode(null);
  }, [removeNode, selectedNodeId, selectNode]);

  const handleDuplicate = useCallback(() => {
    if (!selectedNodeId) return;
    const newNodeId = duplicateNode(selectedNodeId);
    if (newNodeId) selectNode(newNodeId);
  }, [duplicateNode, selectedNodeId, selectNode]);

  const handleToggleVisibility = useCallback(() => {
    if (!selectedNodeId) return;
    toggleNodeVisibility(selectedNodeId);
  }, [toggleNodeVisibility, selectedNodeId]);

  const handleToggleLock = useCallback(() => {
    if (!selectedNodeId) return;
    updateNodeMeta(selectedNodeId, { locked: !isLocked });
  }, [isLocked, updateNodeMeta, selectedNodeId]);

  const moveSelectedTo = useCallback(
    (index: number) => {
      if (!selectedNodeId) return;
      const parent = getParentNode(selectedNodeId);
      moveNode(selectedNodeId, parent?.id ?? null, index);
    },
    [getParentNode, moveNode, selectedNodeId],
  );

  const handleAddChild = useCallback(
    (type: string) => {
      if (!selectedNodeId) return;
      addNode(selectedNodeId, createNodeWithDefaults(type));
    },
    [addNode, selectedNodeId],
  );

  if (!selectedNode) {
    return (
      <Box h="100%">
        <ScrollArea h="100%">
          <Stack p="md" gap="md">
            <Paper shadow="xs" p="xl">
              <Text size="sm" c="dimmed" ta="center">
                {t("selectComponentToEdit")}
              </Text>
            </Paper>
            <CanvasSettings readOnly={readOnly} />
          </Stack>
        </ScrollArea>
      </Box>
    );
  }

  const content: ReactNode = (
    <Stack p="md" gap="md">
      {readOnly ? (
        <Text size="xs" c="dimmed" role="note" data-testid="inspector-view-only">
          {t("inspector.viewOnly")}
        </Text>
      ) : null}

      <NodeHeader
        node={selectedNode}
        slotName={slotInfo?.slotName}
        readOnly={readOnly}
        canMove={canMove}
        canMoveUp={canMoveUp}
        canMoveDown={canMoveDown}
        isHidden={isHidden}
        isLocked={isLocked}
        onDelete={handleDelete}
        onAddChild={handleAddChild}
        onUpdateLabel={handleUpdateLabel}
        onDuplicate={handleDuplicate}
        onToggleVisibility={handleToggleVisibility}
        onToggleLock={handleToggleLock}
        onMoveUp={() => moveSelectedTo(nodeIndex - 1)}
        onMoveDown={() => moveSelectedTo(nodeIndex + 1)}
        onMoveToStart={() => moveSelectedTo(0)}
        onMoveToEnd={() => moveSelectedTo(siblings.length - 1)}
      />

      <InspectorToolbar filters={filters} onChange={setFilters} />

      <Divider />

      {/* key forces remount when node changes, flushing pending edits */}
      <PropsEditor
        key={selectedNode.id}
        node={selectedNode}
        readOnly={readOnly}
        query={filters.query}
        modifiedOnly={filters.modifiedOnly}
        breakpoint={filters.breakpoint}
      />
    </Stack>
  );

  return (
    <Box h="100%">
      <ScrollArea h="100%">{content}</ScrollArea>
    </Box>
  );
});
