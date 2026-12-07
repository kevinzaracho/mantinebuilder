/**
 * ReactNode Prop Control
 *
 * A control for props that accept ReactNode values (like leftSection, rightSection, children).
 * Instead of selecting icons, this opens the AddComponentPopup to add a child component.
 *
 * For slot props, the value can be:
 * - undefined: No value set
 * - SlotValue: An object with type, props, and optionally id (for full PageNode support)
 */

import { getComponentIcon } from "@features/pages/component-icons";
import { AddComponentPopup } from "@features/pages/components/AddComponentPopup";
import { createNodeWithDefaults } from "@features/pages/default-props";
import { getTablerIcon } from "@features/pages/tabler-icons";
import { ActionIcon, Box, Button, Group, Text, Tooltip } from "@mantine/core";
import { IconX } from "@tabler/icons-react";
import { createElement, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";

// SlotValue interface - can be a simple {type, props} or a full PageNode with id
export interface SlotValue {
  type: string;
  props?: Record<string, unknown>;
  id?: string;
  children?: unknown[];
  meta?: Record<string, unknown>;
}

interface ReactNodePropControlProps {
  label: string;
  value: SlotValue | undefined;
  onChange: (value: SlotValue | undefined) => void;
  description?: string;
}

export function ReactNodePropControl({
  label,
  value,
  onChange,
  description,
}: ReactNodePropControlProps) {
  const { t } = useTranslation("pages");
  const selectNode = usePageEditorStore((s) => s.selectNode);
  const setOutlinedNode = usePageEditorStore((s) => s.setOutlinedNode);

  // Handle component selection from popup
  const handleSelect = useCallback(
    (type: string) => {
      // Create a full PageNode so it can be selected and edited
      const newNode = createNodeWithDefaults(type);

      // For TablerIcon, set reasonable defaults for slot context
      if (type === "TablerIcon") {
        newNode.props = {
          ...newNode.props,
          icon: "IconStar",
          color: "currentColor",
          size: "1em",
          strokeWidth: 2,
        };
      }

      onChange(newNode as SlotValue);
    },
    [onChange],
  );

  const handleClear = useCallback(() => {
    onChange(undefined);
  }, [onChange]);

  // Handle click to select the slot node for editing
  const handleClick = useCallback(() => {
    const nodeId = value?.id;
    if (nodeId) {
      selectNode(nodeId);
      setOutlinedNode(nodeId);
    }
  }, [value, selectNode, setOutlinedNode]);

  // Get display info for current value
  const displayInfo = useMemo(() => {
    if (!value) {
      return { hasValue: false, label: t("addComponent"), icon: null };
    }

    const componentType = value.type;

    // Special case for TablerIcon - show the actual icon
    if (componentType === "TablerIcon" && value.props?.icon) {
      const iconName = value.props.icon as string;
      const Icon = getTablerIcon(iconName);
      return {
        hasValue: true,
        label: iconName.replace(/^Icon/, ""),
        icon: Icon ? createElement(Icon, { size: "0.875rem" }) : null,
        canEdit: !!value.id, // Can edit if it's a full PageNode
      };
    }

    // For other components, show component icon
    const ComponentIcon = getComponentIcon(componentType);
    return {
      hasValue: true,
      label: componentType,
      icon: createElement(ComponentIcon, { size: "0.875rem" }),
      canEdit: !!value.id, // Can edit if it's a full PageNode
    };
  }, [value, t]);

  return (
    <Group justify="space-between" wrap="nowrap">
      <Box style={{ minWidth: 0, flex: 1 }}>
        <Text size="sm">{label}</Text>
        {description && (
          <Text size="xs" c="dimmed" lineClamp={1}>
            {description}
          </Text>
        )}
      </Box>

      <Group gap="xs" wrap="nowrap">
        {displayInfo.hasValue ? (
          <>
            <Tooltip
              label={displayInfo.canEdit ? t("editComponent") : undefined}
              disabled={!displayInfo.canEdit}
            >
              <Button
                variant="default"
                size="xs"
                leftSection={displayInfo.icon}
                onClick={displayInfo.canEdit ? handleClick : undefined}
                style={displayInfo.canEdit ? { cursor: "pointer" } : undefined}
              >
                {displayInfo.label}
              </Button>
            </Tooltip>
            <Tooltip label={t("remove")}>
              <ActionIcon
                size="sm"
                variant="subtle"
                color="gray"
                onClick={handleClear}
                aria-label={t("remove")}
              >
                <IconX size="0.875rem" />
              </ActionIcon>
            </Tooltip>
          </>
        ) : (
          <AddComponentPopup
            onSelect={handleSelect}
            buttonVariant="button"
            buttonLabel={t("addComponent")}
            tooltipLabel={t("addComponent")}
            submenuPosition="left"
          />
        )}
      </Group>
    </Group>
  );
}
