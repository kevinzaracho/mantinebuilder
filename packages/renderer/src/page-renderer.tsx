/**
 * Page Renderer
 *
 * Renders a PageNode tree to React components.
 * Uses Mantine components based on the node type.
 *
 * This is the unified renderer for both the main client app and the preview app.
 */

import type { ReactNode, ElementType } from "react";
import { createElement, Fragment } from "react";
import { Box, Alert } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import type { PageNode } from "@mantinebuilder/shared/schemas";
import { getComponentSlotProps } from "@mantinebuilder/shared/constants";
import { migratePageNodesToV9 } from "@mantinebuilder/shared/migrations";
import { mantineComponentsMap } from "./mantine-components";
import { fillRequiredProps } from "./required-props";
import { TablerIcon } from "./components/TablerIcon";
import { isCompoundChild, getValidParents, requiresRefChild } from "./safe-wrappers";

/**
 * Slot value interface - represents a component in a slot prop
 * Can be either a simple SlotValue or a full PageNode
 */
interface SlotValue {
  type: string;
  props?: Record<string, unknown>;
  // If it has an id, it's a PageNode
  id?: string;
  children?: PageNode[];
  meta?: PageNode["meta"];
}

/**
 * Check if a value is a slot value (has type and optionally props)
 */
function isSlotValue(value: unknown): value is SlotValue {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof (value as SlotValue).type === "string"
  );
}

/**
 * Check if a slot value is a full PageNode (has id)
 */
function isPageNode(value: SlotValue): value is PageNode {
  return "id" in value && typeof value.id === "string";
}

/**
 * Render options passed to slot renderer (subset of PageRendererOptions)
 */
type SlotRenderOptions = {
  onNodeClick?: (nodeId: string, event: React.MouseEvent) => void;
  onNodeOutline?: (nodeId: string | null) => void;
  outlinedNodeId?: string | null;
  editorMode?: boolean;
  ghost?: GhostRenderOptions | undefined;
};

/** Ids of an AI ghost preview on the canvas (see canvas-ghost.ts). Ghost nodes are not editable. */
export interface GhostRenderOptions {
  ids: ReadonlySet<string>;
  rootIds: ReadonlySet<string>;
}

/**
 * Render a slot value to a React element
 * Supports TablerIcon, any Mantine component, or full PageNode
 */
function renderSlotValue(slotValue: SlotValue, options: SlotRenderOptions = {}): ReactNode {
  // Check for _hidden on full PageNodes first (before any special cases)
  if (isPageNode(slotValue) && slotValue.meta?._hidden) {
    return null;
  }

  // If it's a full PageNode (has id), render it recursively to get data-node-id
  // This must come BEFORE the TablerIcon special case so that TablerIcon PageNodes
  // are rendered with proper data attributes for selection in the editor
  if (isPageNode(slotValue)) {
    // Pass a subset of options to avoid circular dependency
    return renderPageNode(slotValue, {
      onNodeClick: options.onNodeClick,
      onNodeOutline: options.onNodeOutline,
      outlinedNodeId: options.outlinedNodeId,
      editorMode: options.editorMode,
      ghost: options.ghost,
    });
  }

  // Special case for TablerIcon without id - simple rendering (legacy/non-PageNode slots)
  if (slotValue.type === "TablerIcon" && slotValue.props?.icon) {
    return createElement(TablerIcon, {
      icon: slotValue.props.icon as string,
      color: (slotValue.props.color as string) || "currentColor",
      size: (slotValue.props.size as string) || "1em",
      strokeWidth: (slotValue.props.strokeWidth as number) || 2,
    });
  }

  // For other component types, try to get the component from the map
  const Component = mantineComponentsMap[slotValue.type];
  if (Component) {
    return createElement(Component, slotValue.props ?? {});
  }

  // Unknown component type
  return null;
}

/**
 * Renderer options
 */
export interface PageRendererOptions {
  /** Additional custom components to use */
  customComponents?: Record<string, ElementType>;
  /** Event handlers registry */
  eventHandlers?: Record<string, (...args: unknown[]) => unknown>;
  /** Currently selected node ID (for highlighting in inspector) */
  selectedNodeId?: string | null;
  /** Currently outlined node ID (for outline visualization) */
  outlinedNodeId?: string | null;
  /** Whether we're in editor mode (adds data attributes for selection) */
  editorMode?: boolean;
  /** Callback when a node is clicked (editor mode) */
  onNodeClick?: (nodeId: string, event: React.MouseEvent) => void;
  /** Callback when a node is outlined (editor mode) */
  onNodeOutline?: (nodeId: string | null) => void;
  /** Map of font IDs to CSS font-family values (e.g., "'Adlam Display', sans-serif") */
  fontFamilyMap?: Record<string, string>;
  /** Preview props for live preview - overrides actual props per node */
  previewProps?: Record<string, Record<string, unknown>> | null;
  /** AI ghost preview: these nodes are drawn translucent and carry no editor attributes */
  ghost?: GhostRenderOptions | undefined;
}

/**
 * Render an unknown component fallback (inline to avoid Fast Refresh warning)
 */
function renderUnknownComponent(type: string): ReactNode {
  return createElement(
    Alert,
    {
      color: "red",
      title: "Unknown Component",
      icon: createElement(IconAlertCircle, { size: 16 }),
    } as Record<string, unknown>,
    `Component type "${type}" is not recognized`,
  );
}

/**
 * Render a single PageNode to a React element
 */
export function renderPageNode(
  node: PageNode,
  options: PageRendererOptions = {},
  parentType?: string,
): ReactNode {
  const {
    customComponents = {},
    eventHandlers = {},
    outlinedNodeId,
    editorMode = false,
    fontFamilyMap = {},
    previewProps = null,
    ghost,
  } = options;

  // Skip hidden nodes (don't render them on the canvas)
  if (node.meta?._hidden) {
    return null;
  }

  // A ghost node (an AI preview) is drawn like a dimmed copy: no selection, no hover, no focus
  const isGhost = ghost?.ids.has(node.id) ?? false;
  const isGhostRoot = ghost?.rootIds.has(node.id) ?? false;

  // Get the component from custom components or Mantine map
  const Component = customComponents[node.type] ?? mantineComponentsMap[node.type];

  if (!Component) {
    return renderUnknownComponent(node.type);
  }

  // Check if this is a compound child that requires a valid parent
  // Don't render orphaned compound children to prevent crashes
  if (isCompoundChild(node.type)) {
    const validParents = getValidParents(node.type);
    if (parentType && !validParents.includes(parentType)) {
      return null; // Orphaned - don't render
    }
    if (!parentType && validParents.length > 0) {
      return null; // At root level but requires parent - don't render
    }
  }

  // Check if this component requires a single child that accepts refs (e.g., MenuTarget, Tooltip)
  // Don't render if missing required child to prevent crashes
  if (requiresRefChild(node.type)) {
    if (!node.children || node.children.length === 0) {
      return null; // Missing required ref child - don't render
    }
  }

  // Merge actual props with preview props (preview takes precedence)
  const nodePreviewProps = previewProps?.[node.id];
  const baseProps = nodePreviewProps ? { ...node.props, ...nodePreviewProps } : node.props;

  // Process props - first fill in any missing required props to prevent crashes
  const propsWithRequired = fillRequiredProps(node.type, baseProps ?? {}, node.id);
  const processedProps: Record<string, unknown> = { ...propsWithRequired };

  // Process slot props for this specific component type
  // Slot props are ReactNode props like leftSection, rightSection, icon, label (for some components)
  // The list is determined per-component based on PropDefinition.type === "slot" in mantine-props.ts
  const slotPropsForType = getComponentSlotProps(node.type);
  for (const slotProp of slotPropsForType) {
    const propValue = processedProps[slotProp];
    if (isSlotValue(propValue)) {
      processedProps[slotProp] = renderSlotValue(propValue, {
        outlinedNodeId,
        editorMode,
        ghost,
      });
    }
  }

  // Process font-family prop (ff) - convert font ID to CSS font-family value
  // This is needed because Mantine expects a CSS font-family string like "'Adlam Display', sans-serif"
  // but we store the font ID like "adlam-display"
  if (typeof processedProps.ff === "string" && processedProps.ff in fontFamilyMap) {
    processedProps.ff = fontFamilyMap[processedProps.ff];
  }

  // Process event handler strings
  if (processedProps.onClick && typeof processedProps.onClick === "string") {
    const handlerName = processedProps.onClick;
    processedProps.onClick =
      eventHandlers[handlerName] ??
      (() => {
        console.warn(`Event handler "${handlerName}" not found`);
      });
  }

  if (processedProps.onChange && typeof processedProps.onChange === "string") {
    const handlerName = processedProps.onChange;
    processedProps.onChange =
      eventHandlers[handlerName] ??
      (() => {
        console.warn(`Event handler "${handlerName}" not found`);
      });
  }

  if (processedProps.onSubmit && typeof processedProps.onSubmit === "string") {
    const handlerName = processedProps.onSubmit;
    processedProps.onSubmit =
      eventHandlers[handlerName] ??
      (() => {
        console.warn(`Event handler "${handlerName}" not found`);
      });
  }

  // Render children recursively, passing current node type as parent
  // For components requiring ref children (MenuTarget, Tooltip, etc.), we need to pass
  // the child element directly without Fragment wrappers
  const isRefChildComponent = requiresRefChild(node.type);

  const children = node.children?.map((child, idx) => {
    const rendered = renderPageNode(child, options, node.type);

    // For ref child components, return the rendered element directly (first child only)
    if (isRefChildComponent && idx === 0) {
      return rendered;
    }

    const key = child.id ?? `${node.type}-child-${idx}`;
    return <Fragment key={key}>{rendered}</Fragment>;
  });

  // Components that don't render their own DOM element - they're just wrappers
  // that pass props to their children via cloneElement
  const invisibleWrapperComponents = new Set([
    "Menu",
    "Popover",
    "HoverCard",
    "Tooltip",
    "Indicator",
    "MenuTarget",
    "PopoverTarget",
    "HoverCardTarget",
  ]);
  const isInvisibleWrapper = invisibleWrapperComponents.has(node.type);

  // Add data attributes for the editor
  // Skip invisible wrappers because they don't have DOM elements and would
  // pollute the child's attributes via cloneElement
  if (editorMode && !isInvisibleWrapper && !isGhost) {
    processedProps["data-node-id"] = node.id;
    processedProps["data-node-type"] = node.type;

    // Add outline styling (from RadioIndicator toggle or canvas click)
    if (outlinedNodeId === node.id) {
      processedProps.style = {
        ...(processedProps.style as object),
        outline: "2px solid var(--mantine-color-blue-5)",
        outlineOffset: "-2px",
      };
    }
  }

  // The top of a ghost preview: dimmed, dashed, and out of reach of the pointer, the keyboard and
  // assistive technology. Its children inherit all of that, so they are not styled one by one.
  if (isGhostRoot) {
    processedProps.style = {
      ...(processedProps.style as object),
      opacity: 0.45,
      outline: "1px dashed var(--mantine-color-blue-5)",
      outlineOffset: -1,
      pointerEvents: "none",
    };
    processedProps.inert = true;
    processedProps["aria-hidden"] = true;
    processedProps["data-ghost-preview"] = "";
  }

  // If there are children, add them to props
  if (children && children.length > 0) {
    // For ref child components, pass only the first child directly (no array, no fragment)
    if (isRefChildComponent) {
      processedProps.children = children[0];
    } else {
      processedProps.children = children.length === 1 ? children[0] : children;
    }
  }

  const element = createElement(Component, processedProps);

  // For invisible wrapper components (Menu, Popover, Tooltip, etc.) and
  // components that require ref children (MenuTarget, etc.),
  // wrap them in a span to preserve their data-node-id for selection.
  // Use display:contents so the wrapper doesn't affect layout.
  if (editorMode && isInvisibleWrapper && !isGhost) {
    return createElement(
      "span",
      {
        style: { display: "contents" },
        "data-node-id": node.id,
        "data-node-type": node.type,
      },
      element,
    );
  }

  return element;
}

/**
 * Render a full page from an array of root PageNodes
 */
export function renderPage(nodes: PageNode[], options: PageRendererOptions = {}): ReactNode {
  // Entry point for a whole page tree: saved trees are brought up to Mantine 9 prop names here.
  // The migration is idempotent and returns the same array when nothing changes.
  return (
    <Box data-page-root>
      {migratePageNodesToV9(nodes).map((node) => (
        <Fragment key={node.id}>{renderPageNode(node, options)}</Fragment>
      ))}
    </Box>
  );
}

/**
 * Convert legacy ElementNode format to PageNode format
 * For backwards compatibility with the old renderer
 */
export function convertElementNodeToPageNode(node: {
  component: string;
  props?: Record<string, unknown>;
  children?: unknown;
}): PageNode {
  const children = node.children
    ? Array.isArray(node.children)
      ? node.children
      : [node.children]
    : [];

  return {
    id: (node.props?.id as string) ?? crypto.randomUUID(),
    type: node.component,
    props: node.props,
    children: children
      .filter(
        (
          child,
        ): child is {
          component: string;
          props?: Record<string, unknown>;
          children?: unknown;
        } => typeof child === "object" && child !== null && "component" in child,
      )
      .map(convertElementNodeToPageNode),
  };
}
