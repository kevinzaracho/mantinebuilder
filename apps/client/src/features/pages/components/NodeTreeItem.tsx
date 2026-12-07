/**
 * Node Tree Item: one row of the layers tree, and its children.
 *
 * Accessibility: the row is a `treeitem` (with aria-level, aria-posinset, aria-setsize,
 * aria-expanded and aria-selected). The tree root owns the keyboard model and the roving tab stop.
 * Row buttons are not in the tab order; keyboard users reach the same actions from the inspector.
 *
 * Read-only users see the same rows without any way to change them. Locked nodes cannot be
 * dragged, reordered from the keyboard, renamed or deleted from the tree.
 */

import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useShallow } from "zustand/react/shallow";
import {
  ActionIcon,
  Badge,
  Box,
  Group,
  Menu,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
  UnstyledButton,
  useComputedColorScheme,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import type { PageNode } from "@shared/schemas";
import {
  IconAlertTriangle,
  IconArrowBarToDown,
  IconArrowBarToUp,
  IconArrowDown,
  IconArrowUp,
  IconChevronDown,
  IconCircle,
  IconCircleDot,
  IconCopy,
  IconDotsVertical,
  IconEye,
  IconEyeOff,
  IconLock,
  IconLockOpen,
  IconPencil,
  IconTrash,
} from "@tabler/icons-react";
import {
  createElement,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FocusEvent,
  type MouseEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { getComponentIcon } from "../component-icons";
import { calculateDropPosition, DropIndicator, noChildren, useDragDropOptional } from "../dnd";
import { isCompoundParent, getRequiredChildren, requiresRefChild } from "../safe-wrappers";
import { childEntriesOf } from "./tree-model";
import { isPaletteDrag, PALETTE_MIME, readPalettePayload } from "./palette-drag";
import { usePageNodeTreeContext } from "./PageNodeTreeContext";
import styles from "./PageNodeTree.module.css";

interface RenameFieldProps {
  label: string;
  placeholder: string;
  initialValue: string;
  onCommit: (value: string) => void;
  onCancel: () => void;
}

/** Inline label editor. Focuses itself on mount; Enter or leaving the field commits, Escape cancels. */
function RenameField({ label, placeholder, initialValue, onCommit, onCancel }: RenameFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <TextInput
      ref={inputRef}
      size="xs"
      aria-label={label}
      placeholder={placeholder}
      defaultValue={initialValue}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          onCommit(event.currentTarget.value);
        } else if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
        }
      }}
      onBlur={(event) => onCommit(event.currentTarget.value)}
    />
  );
}

export interface NodeTreeItemProps {
  node: PageNode;
  /** Zero for page-level nodes. */
  depth: number;
  /** One-based position among the siblings, and the sibling count. */
  posInSet: number;
  setSize: number;
  /** Set when the node is a slot value (for example a Button's icon). */
  slotName?: string;
  /** The node that holds the slot value. */
  slotParentId?: string;
}

function NodeTreeItemInner({
  node,
  depth,
  posInSet,
  setSize,
  slotName,
  slotParentId,
}: NodeTreeItemProps) {
  const { t } = useTranslation("pages");
  const tree = usePageNodeTreeContext();

  // Store subscriptions are per node, so only the rows whose state changes re-render.
  const isSelected = usePageEditorStore((s) => s.selectedNodeId === node.id);
  const isOutlined = usePageEditorStore((s) => s.outlinedNodeId === node.id);
  const actions = usePageEditorStore(
    useShallow((s) => ({
      selectNode: s.selectNode,
      setOutlinedNode: s.setOutlinedNode,
      duplicateNode: s.duplicateNode,
      toggleNodeVisibility: s.toggleNodeVisibility,
      updateNodeMeta: s.updateNodeMeta,
      updateNodeProps: s.updateNodeProps,
      removeNode: s.removeNode,
      moveNode: s.moveNode,
      getNodeIndex: s.getNodeIndex,
      getNodeSiblings: s.getNodeSiblings,
      getParentNode: s.getParentNode,
    })),
  );
  const {
    selectNode,
    setOutlinedNode,
    duplicateNode,
    toggleNodeVisibility,
    updateNodeMeta,
    updateNodeProps,
    removeNode,
    moveNode,
    getNodeIndex,
    getNodeSiblings,
    getParentNode,
  } = actions;

  // Optional so the row also renders outside a DragDropProvider.
  const dragDropContext = useDragDropOptional();
  const {
    draggingNodeId = null,
    dropTargetId = null,
    dropPosition = null,
    isValidDrop = false,
    startDrag = () => {},
    updateDropTarget = () => {},
    executeDrop = () => {},
    cancelDrag = () => {},
    isDragSource = () => false,
    isDropTarget = () => false,
    isInvalidTarget = () => false,
  } = dragDropContext ?? {};

  const [menuOpened, setMenuOpened] = useState(false);

  const isSlot = Boolean(slotName);
  const isHidden = node.meta?._hidden === true;
  const isLocked = node.meta?.locked === true;
  const readOnly = tree.readOnly;
  const canReorder = !readOnly && !isSlot && !isLocked;
  const isRenaming = tree.renamingId === node.id;
  const displayName = node.meta?.label || node.type;

  const childEntries = childEntriesOf(node);
  const expandable = childEntries.length > 0;
  const expanded = expandable && !tree.collapsedIds.has(node.id);

  const nodeIndex = useMemo(
    () => (isSlot ? -1 : getNodeIndex(node.id)),
    [getNodeIndex, node.id, isSlot],
  );
  const siblings = useMemo(
    () => (isSlot ? [] : getNodeSiblings(node.id)),
    [getNodeSiblings, node.id, isSlot],
  );
  const canMoveUp = canReorder && nodeIndex > 0;
  const canMoveDown = canReorder && nodeIndex < siblings.length - 1;
  const canMove = canReorder && siblings.length > 1;

  const nodeIcon = useMemo(
    () => createElement(getComponentIcon(node.type), { size: "0.75rem" }),
    [node.type],
  );

  const colorScheme = useComputedColorScheme();
  const isDarkMode = colorScheme === "dark";

  // Visibility props that hide the node in some contexts. Shown as a hint, not as a state.
  const visibilityInfo = useMemo(() => {
    const props = node.props ?? {};
    const reasons: string[] = [];
    if (props.lightHidden && !isDarkMode) reasons.push(t("tree.hiddenInLightMode"));
    if (props.darkHidden && isDarkMode) reasons.push(t("tree.hiddenInDarkMode"));
    if (typeof props.hiddenFrom === "string" && props.hiddenFrom) {
      reasons.push(t("tree.hiddenFrom", { breakpoint: props.hiddenFrom }));
    }
    if (typeof props.visibleFrom === "string" && props.visibleFrom) {
      reasons.push(t("tree.visibleFrom", { breakpoint: props.visibleFrom }));
    }
    return { hasVisibilityProps: reasons.length > 0, tooltipLabel: reasons.join("\n") };
  }, [node.props, isDarkMode, t]);

  // Compound parents (Menu, Tabs...) and ref children that are missing.
  const missingChildrenInfo = useMemo(() => {
    const childTypes = new Set(node.children?.map((c) => c.type) ?? []);
    const reasons: string[] = [];
    if (isCompoundParent(node.type)) {
      const missing = getRequiredChildren(node.type).filter((type) => !childTypes.has(type));
      reasons.push(...missing);
    }
    if (requiresRefChild(node.type) && (!node.children || node.children.length === 0)) {
      reasons.push(t("elementThatAcceptsRef"));
    }
    return {
      hasMissingChildren: reasons.length > 0,
      tooltipLabel: t("componentNeedsChildren", { children: reasons.join(", ") }),
    };
  }, [node.type, node.children, t]);

  const isDragging = isDragSource(node.id);
  const isValidDropTarget = isDropTarget(node.id);
  const isInvalid = isInvalidTarget(node.id);
  const showDropIndicator = dropTargetId === node.id && draggingNodeId !== null;
  const isInsideDropTarget = isValidDropTarget && dropPosition === "inside";
  const isInsideInvalid = isInvalid && dropPosition === "inside";
  // Palette drops (from the insert panel) show their own position, separate from tree moves.
  const [paletteDrop, setPaletteDrop] = useState<"before" | "after" | "inside" | null>(null);
  const paletteLine = paletteDrop === "before" || paletteDrop === "after" ? paletteDrop : null;
  const dropState =
    paletteDrop === "inside" || isInsideDropTarget
      ? "inside"
      : isInsideInvalid
        ? "invalid"
        : undefined;

  const handleRowClick = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation();
      selectNode(node.id);
      setOutlinedNode(node.id);
    },
    [node.id, selectNode, setOutlinedNode],
  );

  const handleRowDoubleClick = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation();
      if (!readOnly && !isSlot && !isLocked) tree.startRename(node.id);
    },
    [isLocked, isSlot, node.id, readOnly, tree],
  );

  const handleToggleExpanded = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation();
      tree.toggleExpanded(node.id);
    },
    [node.id, tree],
  );

  const handleDelete = useCallback(() => {
    modals.openConfirmModal({
      title: isSlot ? t("removeComponent") : t("deleteComponent"),
      children: (
        <Text size="sm">
          {isSlot
            ? t("removeComponentConfirm", { name: displayName })
            : t("deleteComponentConfirm", { name: displayName })}
        </Text>
      ),
      labels: { confirm: isSlot ? t("remove") : t("delete"), cancel: t("cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => {
        if (isSlot && slotParentId && slotName) {
          updateNodeProps(slotParentId, { [slotName]: undefined });
        } else {
          removeNode(node.id);
        }
      },
    });
  }, [displayName, isSlot, node.id, removeNode, slotName, slotParentId, t, updateNodeProps]);

  const handleDuplicate = useCallback(() => {
    setMenuOpened(false);
    const newNodeId = duplicateNode(node.id);
    if (newNodeId) selectNode(newNodeId);
  }, [duplicateNode, node.id, selectNode]);

  const handleToggleVisibility = useCallback(
    (event?: MouseEvent) => {
      event?.stopPropagation();
      setMenuOpened(false);
      toggleNodeVisibility(node.id);
    },
    [node.id, toggleNodeVisibility],
  );

  const handleToggleLock = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation();
      updateNodeMeta(node.id, { locked: !isLocked });
    },
    [isLocked, node.id, updateNodeMeta],
  );

  const moveTo = useCallback(
    (index: number) => {
      setMenuOpened(false);
      const parent = getParentNode(node.id);
      moveNode(node.id, parent?.id ?? null, index);
    },
    [getParentNode, moveNode, node.id],
  );

  const handleOutlineToggle = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation();
      setOutlinedNode(isOutlined ? null : node.id);
    },
    [isOutlined, node.id, setOutlinedNode],
  );

  const handleDragStart = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (!canReorder) {
        event.preventDefault();
        return;
      }
      event.stopPropagation();
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", node.id);
      startDrag(node.id);
    },
    [canReorder, node.id, startDrag],
  );

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (isPaletteDrag(event.dataTransfer.types)) {
        // Slot values have no siblings to insert next to, and read-only viewers cannot insert.
        if (tree.readOnly || isSlot) return;
        event.preventDefault();
        event.stopPropagation();
        const rect = event.currentTarget.getBoundingClientRect();
        const canHoldChildren = !noChildren.includes(node.type);
        setPaletteDrop(calculateDropPosition(event.clientY, rect, canHoldChildren));
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (draggingNodeId === node.id) return;
      const rect = event.currentTarget.getBoundingClientRect();
      updateDropTarget(node.id, event.clientY, rect);
    },
    [draggingNodeId, isSlot, node.id, node.type, tree.readOnly, updateDropTarget],
  );

  const handleDragLeave = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.stopPropagation();
      const related = event.relatedTarget as Node | null;
      if (!related || !event.currentTarget.contains(related)) {
        setPaletteDrop(null);
        updateDropTarget(null, 0, null);
      }
    },
    [updateDropTarget],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      if (isPaletteDrag(event.dataTransfer.types)) {
        const position = paletteDrop;
        setPaletteDrop(null);
        const payload = readPalettePayload(event.dataTransfer.getData(PALETTE_MIME));
        if (payload && position) tree.insertPalette(payload, node.id, position);
        return;
      }
      executeDrop();
    },
    [executeDrop, node.id, paletteDrop, tree],
  );

  const handleFocus = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      if (event.target === event.currentTarget) tree.onRowFocus(node.id);
    },
    [node.id, tree],
  );

  return (
    <div
      role="treeitem"
      aria-label={displayName}
      aria-level={depth + 1}
      aria-setsize={setSize}
      aria-posinset={posInSet}
      aria-expanded={expandable ? expanded : undefined}
      aria-selected={isSelected}
      data-node-id={node.id}
      data-node-type={node.type}
      tabIndex={tree.tabStopId === node.id ? 0 : -1}
      className={styles.treeitem}
      onFocus={handleFocus}
      style={{ position: "relative" }}
    >
      {paletteLine ? <DropIndicator visible position={paletteLine} isValid /> : null}
      {showDropIndicator ? (
        <DropIndicator visible position={dropPosition ?? "inside"} isValid={isValidDrop} />
      ) : null}

      <Group
        className={styles.row}
        data-selected={isSelected}
        data-hidden={isHidden}
        data-dragging={isDragging}
        data-drop={dropState}
        data-outline-row={isOutlined || undefined}
        draggable={canReorder}
        onDragStart={handleDragStart}
        onDragEnd={cancelDrag}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleRowClick}
        onDoubleClick={handleRowDoubleClick}
        wrap="nowrap"
        gap="xs"
        px={6}
        py={4}
      >
        {expandable ? (
          <ActionIcon
            size="sm"
            variant="subtle"
            color="gray"
            tabIndex={-1}
            aria-label={expanded ? t("tree.collapse") : t("tree.expand")}
            onClick={handleToggleExpanded}
          >
            <IconChevronDown
              size="0.875rem"
              style={{
                transform: expanded ? undefined : "rotate(-90deg)",
                transition: "transform 150ms ease",
              }}
            />
          </ActionIcon>
        ) : (
          <Box w={28} style={{ flexShrink: 0 }} aria-hidden />
        )}

        <ThemeIcon size="sm" variant="light" color="gray" aria-hidden>
          {nodeIcon}
        </ThemeIcon>

        <Box style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
          {isRenaming ? (
            <RenameField
              label={t("label")}
              placeholder={node.type}
              initialValue={node.meta?.label ?? ""}
              onCommit={(value) => tree.commitRename(node.id, value)}
              onCancel={tree.cancelRename}
            />
          ) : (
            <Stack gap={2}>
              {slotName ? (
                <Badge size="xs" variant="light" color="blue">
                  {slotName}
                </Badge>
              ) : null}
              {node.meta?.label ? (
                <>
                  <Text size="sm" fw={500} lineClamp={1} title={node.meta.label}>
                    {node.meta.label}
                  </Text>
                  <Text size="xs" c="dimmed" lineClamp={1} title={node.type}>
                    {node.type}
                  </Text>
                </>
              ) : (
                <Text size="sm" lineClamp={1} title={node.type}>
                  {node.type}
                </Text>
              )}
            </Stack>
          )}
        </Box>

        <Group gap={2} wrap="nowrap">
          {missingChildrenInfo.hasMissingChildren ? (
            <Tooltip
              multiline
              label={missingChildrenInfo.tooltipLabel}
              styles={{ tooltip: { whiteSpace: "pre-wrap" } }}
            >
              <ThemeIcon
                size="sm"
                variant="light"
                color="red"
                aria-label={missingChildrenInfo.tooltipLabel}
              >
                <IconAlertTriangle size="0.75rem" />
              </ThemeIcon>
            </Tooltip>
          ) : null}

          {visibilityInfo.hasVisibilityProps ? (
            <Tooltip
              multiline
              label={visibilityInfo.tooltipLabel}
              styles={{ tooltip: { whiteSpace: "pre-wrap" } }}
            >
              <ThemeIcon
                size="sm"
                variant="subtle"
                color="yellow"
                aria-label={visibilityInfo.tooltipLabel}
              >
                <IconEyeOff size="0.75rem" />
              </ThemeIcon>
            </Tooltip>
          ) : null}

          {isLocked ? (
            <Tooltip label={t("tree.locked")}>
              <ThemeIcon size="sm" variant="transparent" color="gray" aria-label={t("tree.locked")}>
                <IconLock size="0.75rem" />
              </ThemeIcon>
            </Tooltip>
          ) : null}

          {tree.renderNodeMarkers?.(node.id)}

          {!readOnly && !isSlot ? (
            <>
              <Tooltip label={isHidden ? t("showComponent") : t("hideComponent")}>
                <ActionIcon
                  size="sm"
                  variant="subtle"
                  color={isHidden ? "yellow" : "gray"}
                  tabIndex={-1}
                  aria-label={isHidden ? t("showComponent") : t("hideComponent")}
                  aria-pressed={isHidden}
                  onClick={handleToggleVisibility}
                >
                  {isHidden ? <IconEyeOff size="0.75rem" /> : <IconEye size="0.75rem" />}
                </ActionIcon>
              </Tooltip>
              <Tooltip label={isLocked ? t("tree.unlock") : t("tree.lock")}>
                <ActionIcon
                  size="sm"
                  variant="subtle"
                  color={isLocked ? "blue" : "gray"}
                  tabIndex={-1}
                  aria-label={isLocked ? t("tree.unlock") : t("tree.lock")}
                  aria-pressed={isLocked}
                  onClick={handleToggleLock}
                >
                  {isLocked ? <IconLock size="0.75rem" /> : <IconLockOpen size="0.75rem" />}
                </ActionIcon>
              </Tooltip>
            </>
          ) : null}

          <Tooltip label={isOutlined ? t("removeOutline") : t("showOutline")}>
            <UnstyledButton
              data-outline-toggle
              tabIndex={-1}
              aria-label={isOutlined ? t("removeOutline") : t("showOutline")}
              aria-pressed={isOutlined}
              onClick={handleOutlineToggle}
              style={{ lineHeight: 0, padding: "0 2px" }}
            >
              {isOutlined ? (
                <IconCircleDot size="0.875rem" color="var(--mantine-color-blue-6)" />
              ) : (
                <IconCircle size="0.875rem" color="var(--mantine-color-dimmed)" />
              )}
            </UnstyledButton>
          </Tooltip>

          {!readOnly ? (
            <Menu position="bottom-end" withinPortal opened={menuOpened} onChange={setMenuOpened}>
              <Menu.Target>
                <ActionIcon
                  size="sm"
                  variant="subtle"
                  color="gray"
                  tabIndex={-1}
                  aria-label={t("options")}
                  onClick={(event: MouseEvent) => event.stopPropagation()}
                >
                  <IconDotsVertical size="0.875rem" />
                </ActionIcon>
              </Menu.Target>

              <Menu.Dropdown>
                <Menu.Item
                  leftSection={<IconPencil size="0.875rem" />}
                  disabled={isSlot || isLocked}
                  onClick={() => {
                    setMenuOpened(false);
                    tree.startRename(node.id);
                  }}
                >
                  {t("rename")}
                </Menu.Item>

                <Menu.Item
                  leftSection={
                    isHidden ? <IconEye size="0.875rem" /> : <IconEyeOff size="0.875rem" />
                  }
                  onClick={() => handleToggleVisibility()}
                >
                  {isHidden ? t("showComponent") : t("hideComponent")}
                </Menu.Item>

                <Menu.Item
                  leftSection={
                    isLocked ? <IconLockOpen size="0.875rem" /> : <IconLock size="0.875rem" />
                  }
                  disabled={isSlot}
                  onClick={() => {
                    setMenuOpened(false);
                    updateNodeMeta(node.id, { locked: !isLocked });
                  }}
                >
                  {isLocked ? t("tree.unlock") : t("tree.lock")}
                </Menu.Item>

                {!isSlot ? (
                  <Menu.Item
                    leftSection={<IconCopy size="0.875rem" />}
                    disabled={readOnly}
                    onClick={handleDuplicate}
                  >
                    {t("duplicate")}
                  </Menu.Item>
                ) : null}

                {canMove ? (
                  <Menu position="left-start" trigger="hover" withinPortal>
                    <Menu.Target>
                      <Menu.Item
                        rightSection={
                          <IconChevronDown size="0.75rem" style={{ transform: "rotate(-90deg)" }} />
                        }
                      >
                        {t("move")}
                      </Menu.Item>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item
                        leftSection={<IconArrowUp size="0.875rem" />}
                        onClick={() => moveTo(nodeIndex - 1)}
                        disabled={!canMoveUp}
                      >
                        {t("moveUp")}
                      </Menu.Item>
                      <Menu.Item
                        leftSection={<IconArrowDown size="0.875rem" />}
                        onClick={() => moveTo(nodeIndex + 1)}
                        disabled={!canMoveDown}
                      >
                        {t("moveDown")}
                      </Menu.Item>
                      <Menu.Divider />
                      <Menu.Item
                        leftSection={<IconArrowBarToUp size="0.875rem" />}
                        onClick={() => moveTo(0)}
                        disabled={nodeIndex === 0}
                      >
                        {t("moveToStart")}
                      </Menu.Item>
                      <Menu.Item
                        leftSection={<IconArrowBarToDown size="0.875rem" />}
                        onClick={() => moveTo(siblings.length - 1)}
                        disabled={nodeIndex === siblings.length - 1}
                      >
                        {t("moveToEnd")}
                      </Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                ) : null}

                <Menu.Divider />

                <Menu.Item
                  color="red"
                  leftSection={<IconTrash size="0.875rem" />}
                  disabled={isLocked}
                  onClick={handleDelete}
                >
                  {t("delete")}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          ) : null}
        </Group>
      </Group>

      {expanded ? (
        <Box component="fieldset" className={styles.children}>
          <Stack gap={2} mt={2}>
            {childEntries.map((entry, index) => (
              <NodeTreeItem
                key={entry.node.id}
                node={entry.node}
                depth={depth + 1}
                posInSet={index + 1}
                setSize={childEntries.length}
                slotName={entry.slotName}
                slotParentId={entry.slotName ? node.id : undefined}
              />
            ))}
          </Stack>
        </Box>
      ) : null}
    </div>
  );
}

/**
 * Memoized NodeTreeItem: re-renders when its node, depth, position or slot info changes. Tree
 * state (focus, collapse, rename) reaches it through context.
 */
export const NodeTreeItem = memo(NodeTreeItemInner);
