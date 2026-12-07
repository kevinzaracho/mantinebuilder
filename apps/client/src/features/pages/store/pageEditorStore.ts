import { randomUuid } from "@mantinebuilder/shared/utils";
import { create, type StoreApi, type UseBoundStore } from "zustand";
import { immer } from "zustand/middleware/immer";
import { current } from "immer";
import { subscribeWithSelector } from "zustand/middleware";
import { temporal, type TemporalState } from "zundo";
import type { PageNode, PageSettings } from "@shared/schemas";
import { createDefaultPageNodes } from "@shared/schemas";
import { ALL_SLOT_PROP_NAMES } from "@shared/constants";
import { isDeepDifferent } from "@lib/utils/is-deep-different";

/**
 * State to track in undo/redo history
 * Only tracks nodesJson and canvasSettings - not UI state like selection
 */
export interface TrackedPageEditorState {
  nodesJson: PageNode[];
  canvasSettings: CanvasSettings;
}

/**
 * Draft storage utilities for auto-saving unsaved changes
 */
const DRAFT_STORAGE_PREFIX = "page-draft:";

function getDraftKey(pageId: string): string {
  return `${DRAFT_STORAGE_PREFIX}${pageId}`;
}

function saveDraft(pageId: string, nodes: PageNode[]): void {
  try {
    localStorage.setItem(getDraftKey(pageId), JSON.stringify(nodes));
  } catch (error) {
    // Storage may be full or unavailable (e.g., private browsing)
    // Drafts are non-critical - page can still save to server
    if (import.meta.env.DEV) {
      console.warn("[PageEditor] Failed to save draft:", error);
    }
  }
}

function loadDraft(pageId: string): PageNode[] | null {
  try {
    const draft = localStorage.getItem(getDraftKey(pageId));
    if (draft) {
      return JSON.parse(draft) as PageNode[];
    }
  } catch (error) {
    // Storage unavailable or data corrupted - return null to use server data
    if (import.meta.env.DEV) {
      console.warn("[PageEditor] Failed to load draft:", error);
    }
  }
  return null;
}

function clearDraft(pageId: string): void {
  try {
    localStorage.removeItem(getDraftKey(pageId));
  } catch (error) {
    // Non-critical - draft will be overwritten on next save
    if (import.meta.env.DEV) {
      console.warn("[PageEditor] Failed to clear draft:", error);
    }
  }
}

/**
 * Compare two PageNode arrays for deep equality
 * Used to determine if a draft has actual changes from the server data
 */
function areNodesEqual(draft: PageNode[], serverNodes: PageNode[]): boolean {
  // Fast path: reference equality (immer produces new refs on change)
  if (draft === serverNodes) return true;
  return !isDeepDifferent(draft, serverNodes);
}

/**
 * Check if a draft exists for a page
 */
export function hasDraft(pageId: string): boolean {
  return localStorage.getItem(getDraftKey(pageId)) !== null;
}

/**
 * Canvas settings for the page editor
 * These settings are stored separately from the page content and control
 * the visual appearance of the canvas in the editor.
 */
export interface CanvasSettings {
  /** Background color of the canvas (CSS color value or Mantine variable) */
  backgroundColor: string;
}

/**
 * Where the page document comes from. "rest": REST load and save, drafts in localStorage.
 * "room": the project room delivers and saves changes (see features/collab); no REST saves
 * and no drafts, unless the room is unreachable for a while and the user saves explicitly.
 */
export type SyncMode = "rest" | "room";

const DEFAULT_CANVAS_SETTINGS: CanvasSettings = {
  backgroundColor: "var(--mantine-color-body)",
};

/**
 * Page Editor State
 *
 * Represents the complete state of the page editor, including:
 * - Current page being edited
 * - Node tree (the actual page content)
 * - Selection and outline state
 * - Canvas settings
 * - Dirty/saving state for persistence
 * - Preview props for live preview without committing changes
 *
 * @example
 * ```ts
 * const { nodesJson, selectedNodeId, isDirty } = usePageEditorStore();
 * ```
 */
export interface PageEditorState {
  /** ID of the page currently being edited, null if no page is open */
  currentPageId: string | null;
  /** Display name of the current page */
  currentPageName: string;

  /**
   * The node tree representing the page content.
   * This is an array of root-level nodes, each potentially having children.
   */
  nodesJson: PageNode[];

  /**
   * The last saved state of the nodes (for comparison after undo/redo)
   * Used to determine if current state differs from saved state
   */
  savedNodesJson: PageNode[];

  /**
   * The last saved canvas settings (for comparison after undo/redo)
   */
  savedCanvasSettings: CanvasSettings;

  /** ID of the currently selected node (being edited in inspector) */
  selectedNodeId: string | null;
  /** ID of the node being outlined on the canvas (hover state) */
  outlinedNodeId: string | null;

  /** Visual settings for the editor canvas */
  canvasSettings: CanvasSettings;

  /** True if the page has unsaved changes */
  isDirty: boolean;

  /** True if canvas settings have unsaved changes */
  isSettingsDirty: boolean;

  /** True while the page is being saved to the server */
  isSaving: boolean;
  /** True if the last save attempt failed */
  saveError: boolean;

  /**
   * Preview props for live preview - these are applied visually
   * but not committed to the actual node props until Apply is clicked.
   * Structure: { [nodeId]: { [propName]: value } }
   */
  previewProps: Record<string, Record<string, unknown>> | null;

  /** True when inline preview mode is active (fullscreen preview) */
  isPreviewMode: boolean;

  /** Current viewport preset index (0=Desktop, 1=Tablet, 2=Mobile) for iframe canvas */
  viewportIndex: number;

  /** Current iframe canvas dimensions (reported by the iframe) */
  canvasSize: { width: number; height: number } | null;

  /** Where the document comes from (REST or the project room) */
  syncMode: SyncMode;
  /** Room mode: true once the room has delivered the page (the canvas waits for it) */
  roomLoaded: boolean;
}

/**
 * Page Editor Actions
 *
 * Methods for manipulating the page editor state.
 * All node operations automatically set isDirty to true.
 */
export interface PageEditorActions {
  /**
   * Set the current page being edited
   * @param pageId - The page ID (or null to clear)
   * @param name - Display name of the page
   * @param nodes - The page's node tree
   * @param settings - Optional page settings (canvas background, etc.)
   */
  setCurrentPage: (
    pageId: string | null,
    name: string,
    nodes: PageNode[],
    settings?: PageSettings | null,
  ) => void;

  /** Clear the current page and reset all editor state */
  clearCurrentPage: () => void;

  /**
   * Replace the entire node tree
   * @param nodes - New node array
   */
  setNodesJson: (nodes: PageNode[]) => void;

  /**
   * Update a node's properties
   * @param nodeId - ID of the node to update
   * @param updates - Partial node object with properties to update
   */
  updateNode: (nodeId: string, updates: Partial<PageNode>) => void;

  /**
   * Merge new props into a node's props object
   * @param nodeId - ID of the node
   * @param props - Props to merge
   */
  updateNodeProps: (nodeId: string, props: Record<string, unknown>) => void;

  /**
   * Update a node's meta properties (visibility, locked, etc.)
   * @param nodeId - ID of the node
   * @param meta - Meta properties to merge
   */
  updateNodeMeta: (nodeId: string, meta: Record<string, unknown>) => void;

  /**
   * Add a new node to the tree
   * @param parentId - ID of parent node, or null to add at root level
   * @param node - The node to add
   * @param index - Optional index position (appends if not specified)
   */
  addNode: (parentId: string | null, node: PageNode, index?: number) => void;

  /**
   * Remove a node from the tree
   * @param nodeId - ID of the node to remove
   */
  removeNode: (nodeId: string) => void;

  /**
   * Move a node to a new parent or position
   * @param nodeId - ID of the node to move
   * @param newParentId - ID of new parent, or null for root level
   * @param index - Optional index position
   */
  moveNode: (nodeId: string, newParentId: string | null, index?: number) => void;

  /**
   * Duplicate a node with a new ID
   * @param nodeId - ID of the node to duplicate
   * @returns The new node's ID, or null if the node wasn't found
   */
  duplicateNode: (nodeId: string) => string | null;

  /**
   * Wrap a node in a new container, in one history step. The wrapper takes the node's place among
   * its siblings and becomes the parent of the node, which is then selected in the wrapper's place.
   * @returns the wrapper's id, or null when the node is not in a sibling list (slot props)
   */
  wrapNode: (nodeId: string, wrapper: PageNode) => string | null;

  /**
   * Replace a container with its children, in its place (one history step).
   * @returns the ids of the children that moved, or null when there was nothing to unwrap
   */
  unwrapNode: (nodeId: string) => string[] | null;

  /**
   * Move a node one place up (step -1) or down (step 1) among its siblings.
   * @returns true when the node moved
   */
  moveNodeBy: (nodeId: string, step: 1 | -1) => boolean;

  /**
   * Toggle a node's visibility (meta.hidden)
   * @param nodeId - ID of the node
   */
  toggleNodeVisibility: (nodeId: string) => void;

  /**
   * Select a node for editing in the inspector
   * @param nodeId - ID of the node, or null to deselect
   */
  selectNode: (nodeId: string | null) => void;

  /**
   * Set the outlined node (hover highlight on canvas)
   * @param nodeId - ID of the node, or null to clear outline
   */
  setOutlinedNode: (nodeId: string | null) => void;

  /** Set the dirty state manually */
  setDirty: (isDirty: boolean) => void;
  /** Set the saving state */
  setSaving: (isSaving: boolean) => void;
  /** Set the save error state */
  setSaveError: (saveError: boolean) => void;

  /**
   * Mark the current state as saved
   * Called after successful save to update the reference for dirty checking
   */
  markAsSaved: () => void;

  /**
   * Check if current state differs from saved state
   * Used after undo/redo to determine if changes exist
   */
  checkDirtyState: () => boolean;

  /** Clear the draft from localStorage (call after successful save) */
  clearDraft: () => void;
  /** Discard the draft and mark as clean (caller should refetch from server) */
  discardDraft: () => void;

  /**
   * Update canvas settings
   * @param settings - Partial settings to merge
   */
  updateCanvasSettings: (settings: Partial<CanvasSettings>) => void;

  // Get settings in PageSettings format for saving
  getPageSettings: () => PageSettings;

  /**
   * Set preview props for a node (for live preview without committing)
   * @param nodeId - ID of the node
   * @param props - Props to preview
   */
  setPreviewProps: (nodeId: string, props: Record<string, unknown>) => void;

  /**
   * Clear all preview props (restore to committed state)
   */
  clearPreviewProps: () => void;

  /**
   * Get effective props for a node (actual props merged with preview props)
   * @param nodeId - ID of the node
   */
  getEffectiveProps: (nodeId: string) => Record<string, unknown> | undefined;

  // Helpers
  getNodeById: (nodeId: string) => PageNode | null;
  getParentNode: (nodeId: string) => PageNode | null;
  getNodeIndex: (nodeId: string) => number;
  getNodeSiblings: (nodeId: string) => PageNode[];
  /** Get slot info for a node (returns slot name and parent id if node is inside a slot prop) */
  getSlotInfo: (nodeId: string) => { slotName: string; parentId: string } | null;

  /** Set the inline preview mode state */
  setPreviewMode: (isPreviewMode: boolean) => void;

  /** Set the viewport preset index */
  setViewportIndex: (index: number) => void;

  /** Update canvas size (from iframe CANVAS_RESIZE message) */
  setCanvasSize: (size: { width: number; height: number } | null) => void;

  /** Switches between the REST flow and the project room (set by the room binding) */
  setSyncMode: (mode: SyncMode) => void;
  /**
   * Loads the page the room delivered (its first snapshot). Not dirty, never reads drafts.
   * The caller clears the undo history.
   */
  loadRoomPage: (page: {
    id: string;
    name: string;
    nodes: PageNode[];
    backgroundColor: string;
  }) => void;
  /** Replaces the document with the room's state (remote changes and resyncs) */
  applyRoomPage: (nodes: PageNode[], backgroundColor: string) => void;
}

/**
 * Slot prop names that can contain PageNode values.
 * Imported from shared constants to keep in sync with componentSlotProps.
 */
const SLOT_PROPS = ALL_SLOT_PROP_NAMES;

/**
 * Check if a value is a PageNode (has id and type)
 */
function isPageNode(value: unknown): value is PageNode {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    "type" in value &&
    typeof (value as PageNode).id === "string" &&
    typeof (value as PageNode).type === "string"
  );
}

/**
 * Find a node by ID in a nodes array (also searches in slot props)
 * Exported for use in selectors for reactive node lookups
 */
export function findNodeById(nodes: PageNode[], nodeId: string): PageNode | null {
  for (const node of nodes) {
    if (node.id === nodeId) return node;

    // Search in slot props
    if (node.props) {
      for (const propName of SLOT_PROPS) {
        const propValue = node.props[propName];
        if (isPageNode(propValue) && propValue.id === nodeId) {
          return propValue;
        }
      }
    }

    // Search in children
    if (node.children) {
      const found = findNodeById(node.children, nodeId);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Find parent node of a node by ID (returns null for root-level nodes)
 * Also searches in slot props (returns the node containing the slot)
 */
function findParentNode(nodes: PageNode[], nodeId: string): PageNode | null {
  for (const node of nodes) {
    // Check if the node is in a slot prop
    if (node.props) {
      for (const propName of SLOT_PROPS) {
        const propValue = node.props[propName];
        if (isPageNode(propValue) && propValue.id === nodeId) {
          return node; // The parent is the node containing the slot
        }
      }
    }

    // Check in children
    if (node.children) {
      for (const child of node.children) {
        if (child.id === nodeId) return node;
      }
      const found = findParentNode(node.children, nodeId);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Find slot info for a node (returns slot name and parent id if node is inside a slot prop)
 */
function findSlotInfo(
  nodes: PageNode[],
  nodeId: string,
): { slotName: string; parentId: string } | null {
  for (const node of nodes) {
    // Check if the node is in a slot prop
    if (node.props) {
      for (const propName of SLOT_PROPS) {
        const propValue = node.props[propName];
        if (isPageNode(propValue) && propValue.id === nodeId) {
          return { slotName: propName, parentId: node.id };
        }
      }
    }

    // Search in children
    if (node.children) {
      const found = findSlotInfo(node.children, nodeId);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Update a node in the nodes array (mutating)
 * Also searches and updates nodes in slot props
 */
function updateNodeInTree(nodes: PageNode[], nodeId: string, updates: Partial<PageNode>): boolean {
  for (const node of nodes) {
    if (node.id === nodeId) {
      Object.assign(node, updates);
      return true;
    }

    // Check in slot props
    if (node.props) {
      for (const propName of SLOT_PROPS) {
        const propValue = node.props[propName];
        if (isPageNode(propValue) && propValue.id === nodeId) {
          Object.assign(propValue, updates);
          return true;
        }
      }
    }

    // Check in children
    if (node.children) {
      if (updateNodeInTree(node.children, nodeId, updates)) return true;
    }
  }
  return false;
}

/**
 * Remove a node from the nodes array (mutating)
 * Returns true if node was found and removed
 */
function removeNodeFromTree(nodes: PageNode[], nodeId: string): boolean {
  // Check root level
  const rootIndex = nodes.findIndex((node) => node.id === nodeId);
  if (rootIndex !== -1) {
    nodes.splice(rootIndex, 1);
    return true;
  }

  // Check nested children
  for (const node of nodes) {
    if (node.children) {
      const index = node.children.findIndex((child) => child.id === nodeId);
      if (index !== -1) {
        node.children.splice(index, 1);
        return true;
      }
      if (removeNodeFromTree(node.children, nodeId)) return true;
    }
  }

  return false;
}

/**
 * Add a node to a parent or root level (mutating)
 * If parentId is null, adds to root level
 */
function addNodeToParent(
  nodes: PageNode[],
  parentId: string | null,
  node: PageNode,
  index?: number,
): boolean {
  // Add to root level
  if (parentId === null) {
    if (index !== undefined && index >= 0 && index <= nodes.length) {
      nodes.splice(index, 0, node);
    } else {
      nodes.push(node);
    }
    return true;
  }

  // Find parent and add as child
  for (const parent of nodes) {
    if (parent.id === parentId) {
      if (!parent.children) parent.children = [];
      if (index !== undefined && index >= 0 && index <= parent.children.length) {
        parent.children.splice(index, 0, node);
      } else {
        parent.children.push(node);
      }
      return true;
    }
    if (parent.children) {
      if (addNodeToParent(parent.children, parentId, node, index)) return true;
    }
  }

  return false;
}

/**
 * Get the index of a node within its siblings (or root level)
 */
function getNodeIndex(nodes: PageNode[], nodeId: string): number {
  // Check root level
  const rootIndex = nodes.findIndex((node) => node.id === nodeId);
  if (rootIndex !== -1) return rootIndex;

  // Check nested children
  for (const node of nodes) {
    if (node.children) {
      const childIndex = node.children.findIndex((child) => child.id === nodeId);
      if (childIndex !== -1) return childIndex;
      const nestedIndex = getNodeIndex(node.children, nodeId);
      if (nestedIndex !== -1) return nestedIndex;
    }
  }

  return -1;
}

/**
 * Get all siblings of a node (including the node itself)
 */
function getNodeSiblings(nodes: PageNode[], nodeId: string): PageNode[] {
  // Check root level
  const isRoot = nodes.some((node) => node.id === nodeId);
  if (isRoot) return nodes;

  // Check nested children
  for (const node of nodes) {
    if (node.children) {
      const isChild = node.children.some((child) => child.id === nodeId);
      if (isChild) return node.children;
      const nestedSiblings = getNodeSiblings(node.children, nodeId);
      if (nestedSiblings.length > 0) return nestedSiblings;
    }
  }

  return [];
}

/**
 * Deep clone a node with new IDs
 * Also clones nodes inside slot props (leftSection, rightSection, icon, etc.)
 */
function cloneNodeWithNewIds(node: PageNode): PageNode {
  // Clone slot props with new IDs
  const clonedProps = node.props ? { ...node.props } : undefined;
  if (clonedProps) {
    for (const propName of SLOT_PROPS) {
      const propValue = clonedProps[propName];
      if (isPageNode(propValue)) {
        clonedProps[propName] = cloneNodeWithNewIds(propValue);
      }
    }
  }

  const newNode: PageNode = {
    ...node,
    id: randomUuid(),
    props: clonedProps,
    children: node.children?.map((child) => cloneNodeWithNewIds(child)),
  };
  return newNode;
}

/**
 * Deep equality check for nodes arrays
 * Used to avoid storing identical states in history
 */
function areNodesDeepEqual(a: PageNode[], b: PageNode[]): boolean {
  // Fast path: reference equality (immer produces new refs on change)
  if (a === b) return true;
  return !isDeepDifferent(a, b);
}

/**
 * Page Editor Store
 *
 * Uses temporal middleware from zundo for undo/redo functionality.
 * Only tracks nodesJson and canvasSettings in history.
 */
type PageEditorStore = UseBoundStore<
  Omit<
    Omit<
      Omit<StoreApi<PageEditorState & PageEditorActions>, "subscribe"> & {
        subscribe: {
          (
            listener: (
              selectedState: PageEditorState & PageEditorActions,
              previousSelectedState: PageEditorState & PageEditorActions,
            ) => void,
          ): () => void;
          <U>(
            selector: (state: PageEditorState & PageEditorActions) => U,
            listener: (selectedState: U, previousSelectedState: U) => void,
            options?: { equalityFn?: (a: U, b: U) => boolean; fireImmediately?: boolean },
          ): () => void;
        };
      },
      "temporal"
    > & {
      temporal: StoreApi<TemporalState<TrackedPageEditorState>>;
    },
    "setState"
  > & {
    setState(
      nextStateOrUpdater:
        | (PageEditorState & PageEditorActions)
        | Partial<PageEditorState & PageEditorActions>
        | ((
            state: PageEditorState & PageEditorActions,
          ) =>
            | (PageEditorState & PageEditorActions)
            | Partial<PageEditorState & PageEditorActions>),
      shouldReplace?: boolean,
    ): void;
  }
>;

export const usePageEditorStore: PageEditorStore = create<PageEditorState & PageEditorActions>()(
  subscribeWithSelector(
    temporal(
      immer((set, get) => ({
        // Initial state
        currentPageId: null,
        currentPageName: "",
        nodesJson: [],
        savedNodesJson: [],
        savedCanvasSettings: { ...DEFAULT_CANVAS_SETTINGS },
        selectedNodeId: null,
        outlinedNodeId: null,
        canvasSettings: { ...DEFAULT_CANVAS_SETTINGS },
        isDirty: false,
        isSettingsDirty: false,
        isSaving: false,
        saveError: false,
        previewProps: null,
        isPreviewMode: false,
        viewportIndex: 0,
        canvasSize: null,
        syncMode: "rest",
        roomLoaded: false,

        // Page management
        setCurrentPage: (pageId, name, nodes, settings) => {
          set((state) => {
            // Check if this is a refetch of the same page (preserve selection)
            const isSamePage = state.currentPageId === pageId;

            state.currentPageId = pageId;
            state.currentPageName = name;

            const serverNodes = nodes ?? createDefaultPageNodes();

            // Store the server state as the "saved" reference for dirty checking
            const savedSettings = {
              backgroundColor:
                settings?.canvas?.backgroundColor ?? DEFAULT_CANVAS_SETTINGS.backgroundColor,
            };
            state.savedNodesJson = structuredClone(serverNodes); // Deep clone
            state.savedCanvasSettings = { ...savedSettings };

            // Clear preview when loading a page
            state.previewProps = null;

            // If this is a refetch of the same page AND we have unsaved changes,
            // preserve the current nodesJson to avoid losing user edits
            if (isSamePage && state.isDirty) {
              // Keep current nodesJson, don't overwrite with server data
              // The user's changes are preserved until they save or discard
              return;
            }

            // Check for unsaved draft first (only when switching pages, and never in room mode:
            // the room is the source of truth there)
            let loadedFromDraft = false;
            if (pageId && !isSamePage && state.syncMode === "rest") {
              const draft = loadDraft(pageId);
              if (draft) {
                // Only use the draft if it's actually different from server data
                if (!areNodesEqual(draft, serverNodes)) {
                  state.nodesJson = draft;
                  state.isDirty = true; // Mark as dirty since we have unsaved changes
                  loadedFromDraft = true;
                } else {
                  // Draft is identical to server data, clear it
                  clearDraft(pageId);
                }
              }
            }

            if (!loadedFromDraft) {
              state.nodesJson = serverNodes;
              state.isDirty = false;
            }

            // Only reset selection when switching to a different page
            if (!isSamePage) {
              state.selectedNodeId = null;
              state.outlinedNodeId = null;
            }

            if (!loadedFromDraft) {
              state.isDirty = false;
            }
            state.isSettingsDirty = false;
            state.saveError = false;
            // Load canvas settings from page settings
            state.canvasSettings = savedSettings;
          });
        },

        clearCurrentPage: () => {
          set((state) => {
            state.roomLoaded = false;
            state.currentPageId = null;
            state.currentPageName = "";
            state.nodesJson = [];
            state.savedNodesJson = [];
            state.savedCanvasSettings = { ...DEFAULT_CANVAS_SETTINGS };
            state.selectedNodeId = null;
            state.outlinedNodeId = null;
            state.isDirty = false;
            state.isSettingsDirty = false;
            state.saveError = false;
            state.canvasSettings = { ...DEFAULT_CANVAS_SETTINGS };
            state.previewProps = null;
          });
        },

        // Node tree modifications
        setNodesJson: (nodes) => {
          set((state) => {
            state.nodesJson = nodes;
            state.isDirty = true;
          });
        },

        updateNode: (nodeId, updates) => {
          set((state) => {
            updateNodeInTree(state.nodesJson, nodeId, updates);
            state.isDirty = true;
          });
        },

        updateNodeProps: (nodeId, props) => {
          set((state) => {
            const node = findNodeById(state.nodesJson, nodeId);
            if (node) {
              node.props = { ...node.props, ...props };
              state.isDirty = true;
              // Clear preview for this node when committing changes
              if (state.previewProps && state.previewProps[nodeId]) {
                delete state.previewProps[nodeId];
                if (Object.keys(state.previewProps).length === 0) {
                  state.previewProps = null;
                }
              }
            }
          });
        },

        updateNodeMeta: (nodeId, meta) => {
          set((state) => {
            const node = findNodeById(state.nodesJson, nodeId);
            if (node) {
              node.meta = { ...node.meta, ...meta };
              state.isDirty = true;
            }
          });
        },

        addNode: (parentId, node, index) => {
          set((state) => {
            addNodeToParent(state.nodesJson, parentId, node, index);
            state.isDirty = true;
          });
        },

        removeNode: (nodeId) => {
          set((state) => {
            removeNodeFromTree(state.nodesJson, nodeId);

            // Clear selection if removed node was selected
            if (state.selectedNodeId === nodeId) {
              state.selectedNodeId = null;
            }
            // Clear outline if removed node was outlined
            if (state.outlinedNodeId === nodeId) {
              state.outlinedNodeId = null;
            }

            state.isDirty = true;
          });
        },

        moveNode: (nodeId, newParentId, index) => {
          set((state) => {
            // Find the node to move
            const node = findNodeById(state.nodesJson, nodeId);
            if (!node) return;

            // Clone the node (use current() to escape immer draft proxy)
            const nodeCopy = current(node) as PageNode;

            // Remove from current position
            removeNodeFromTree(state.nodesJson, nodeId);

            // Add to new position
            addNodeToParent(state.nodesJson, newParentId, nodeCopy, index);

            state.isDirty = true;
          });
        },

        duplicateNode: (nodeId) => {
          let newNodeId: string | null = null;
          set((state) => {
            // Find the node to duplicate
            const node = findNodeById(state.nodesJson, nodeId);
            if (!node) return;

            // Find parent and index
            const parent = findParentNode(state.nodesJson, nodeId);
            const parentId = parent?.id ?? null;
            const siblings = parent?.children ?? state.nodesJson;
            const currentIndex = siblings.findIndex((n: PageNode) => n.id === nodeId);

            // Clone node with new IDs
            const newNode = cloneNodeWithNewIds(node);
            newNodeId = newNode.id;

            // Add label to indicate it's a copy
            if (node.meta?.label) {
              newNode.meta = { ...newNode.meta, label: `${node.meta.label} (copy)` };
            }

            // Insert after current node
            addNodeToParent(state.nodesJson, parentId, newNode, currentIndex + 1);

            state.isDirty = true;
          });
          return newNodeId;
        },

        wrapNode: (nodeId, wrapper) => {
          let wrapperId: string | null = null;
          set((state) => {
            const siblings = getNodeSiblings(state.nodesJson, nodeId);
            const index = siblings.findIndex((node) => node.id === nodeId);
            if (index === -1) return;

            const node = current(siblings[index]) as PageNode;
            siblings.splice(index, 1, { ...wrapper, children: [node] });
            wrapperId = wrapper.id;
            state.selectedNodeId = wrapper.id;
            state.isDirty = true;
          });
          return wrapperId;
        },

        unwrapNode: (nodeId) => {
          let movedIds: string[] | null = null;
          set((state) => {
            const siblings = getNodeSiblings(state.nodesJson, nodeId);
            const index = siblings.findIndex((node) => node.id === nodeId);
            if (index === -1) return;

            const node = current(siblings[index]) as PageNode;
            const children = node.children ?? [];
            if (children.length === 0) return;

            siblings.splice(index, 1, ...children);
            movedIds = children.map((child) => child.id);
            if (state.selectedNodeId === nodeId) {
              state.selectedNodeId = movedIds[0] ?? null;
            }
            if (state.outlinedNodeId === nodeId) {
              state.outlinedNodeId = null;
            }
            state.isDirty = true;
          });
          return movedIds;
        },

        moveNodeBy: (nodeId, step) => {
          let moved = false;
          set((state) => {
            const siblings = getNodeSiblings(state.nodesJson, nodeId);
            const index = siblings.findIndex((node) => node.id === nodeId);
            const target = index + step;
            if (index === -1 || target < 0 || target >= siblings.length) return;

            const [item] = siblings.splice(index, 1);
            if (!item) return;
            siblings.splice(target, 0, current(item) as PageNode);
            moved = true;
            state.isDirty = true;
          });
          return moved;
        },

        toggleNodeVisibility: (nodeId) => {
          set((state) => {
            const node = findNodeById(state.nodesJson, nodeId);
            if (!node) return;

            // Toggle the _hidden meta property
            node.meta = {
              ...node.meta,
              _hidden: !node.meta?._hidden,
            };

            state.isDirty = true;
          });
        },

        // Selection
        selectNode: (nodeId) => {
          set((state) => {
            state.selectedNodeId = nodeId;
          });
        },

        setOutlinedNode: (nodeId) => {
          set((state) => {
            state.outlinedNodeId = nodeId;
          });
        },

        // State management
        setDirty: (isDirty) => {
          set((state) => {
            // In room mode every change is already sent: nothing is ever unsaved
            state.isDirty = state.syncMode === "room" ? false : isDirty;
          });
        },

        setSaving: (isSaving) => {
          set((state) => {
            state.isSaving = isSaving;
          });
        },

        setSaveError: (saveError) => {
          set((state) => {
            state.saveError = saveError;
          });
        },

        markAsSaved: () => {
          set((state) => {
            // Update the saved state reference to current state
            // Use current() to get a plain deep copy from the immer draft
            state.savedNodesJson = current(state.nodesJson);
            state.savedCanvasSettings = { ...state.canvasSettings };
            state.isDirty = false;
            state.isSettingsDirty = false;
          });
        },

        checkDirtyState: () => {
          const state = get();
          // Room mode: nothing waits for a REST save
          if (state.syncMode === "room") return false;
          // Fast path: reference equality (immer produces new refs when mutated)
          if (
            state.nodesJson === state.savedNodesJson &&
            state.canvasSettings === state.savedCanvasSettings
          ) {
            return false;
          }
          // Slow path: deep comparison for edge cases
          const nodesChanged = isDeepDifferent(state.nodesJson, state.savedNodesJson);
          const settingsChanged = isDeepDifferent(state.canvasSettings, state.savedCanvasSettings);
          return nodesChanged || settingsChanged;
        },

        // Draft management
        clearDraft: () => {
          const { currentPageId } = get();
          if (currentPageId) {
            clearDraft(currentPageId);
          }
        },

        discardDraft: () => {
          const { currentPageId } = get();
          if (currentPageId) {
            clearDraft(currentPageId);
          }
          // Note: Caller should refetch the page from server after this
          set((state) => {
            state.isDirty = false;
          });
        },

        // Canvas settings
        updateCanvasSettings: (settings) => {
          set((state) => {
            state.canvasSettings = { ...state.canvasSettings, ...settings };
            state.isSettingsDirty = true;
            state.isDirty = true;
          });
        },

        // Get settings in PageSettings format for saving
        getPageSettings: () => {
          const { canvasSettings } = get();
          return {
            canvas: {
              backgroundColor: canvasSettings.backgroundColor,
            },
          };
        },

        // Helpers
        getNodeById: (nodeId) => {
          return findNodeById(get().nodesJson, nodeId);
        },

        getParentNode: (nodeId) => {
          return findParentNode(get().nodesJson, nodeId);
        },

        getNodeIndex: (nodeId) => {
          return getNodeIndex(get().nodesJson, nodeId);
        },

        getNodeSiblings: (nodeId) => {
          return getNodeSiblings(get().nodesJson, nodeId);
        },

        getSlotInfo: (nodeId) => {
          return findSlotInfo(get().nodesJson, nodeId);
        },

        // Preview props for live preview
        setPreviewProps: (nodeId, props) => {
          set((state) => {
            if (!state.previewProps) {
              state.previewProps = {};
            }
            state.previewProps[nodeId] = {
              ...state.previewProps[nodeId],
              ...props,
            };
          });
        },

        clearPreviewProps: () => {
          set((state) => {
            state.previewProps = null;
          });
        },

        getEffectiveProps: (nodeId) => {
          const state = get();
          const node = findNodeById(state.nodesJson, nodeId);
          if (!node) return undefined;

          const preview = state.previewProps?.[nodeId];
          if (!preview) return node.props;

          return { ...node.props, ...preview };
        },

        setPreviewMode: (isPreviewMode) => {
          set((state) => {
            state.isPreviewMode = isPreviewMode;
          });
        },

        setViewportIndex: (index) => {
          set((state) => {
            state.viewportIndex = index;
          });
        },

        setCanvasSize: (size) => {
          set((state) => {
            state.canvasSize = size;
          });
        },

        // Room mode
        setSyncMode: (mode) => {
          set((state) => {
            state.syncMode = mode;
          });
        },

        loadRoomPage: ({ id, name, nodes, backgroundColor }) => {
          set((state) => {
            const isSamePage = state.currentPageId === id;
            state.currentPageId = id;
            state.currentPageName = name;
            state.nodesJson = nodes;
            state.canvasSettings = { backgroundColor };
            // Room mode never compares with the saved state, so both start equal
            state.savedNodesJson = nodes;
            state.savedCanvasSettings = { backgroundColor };
            state.previewProps = null;
            state.isDirty = false;
            state.isSettingsDirty = false;
            state.saveError = false;
            state.roomLoaded = true;
            if (!isSamePage) {
              state.selectedNodeId = null;
              state.outlinedNodeId = null;
            }
          });
        },

        applyRoomPage: (nodes, backgroundColor) => {
          set((state) => {
            state.nodesJson = nodes;
            state.canvasSettings = { backgroundColor };
            state.isDirty = false;
            // Selection and outline follow the nodes: a node removed by someone else is dropped
            if (state.selectedNodeId && !findNodeById(nodes, state.selectedNodeId)) {
              state.selectedNodeId = null;
            }
            if (state.outlinedNodeId && !findNodeById(nodes, state.outlinedNodeId)) {
              state.outlinedNodeId = null;
            }
          });
        },
      })),
      // Temporal middleware options for undo/redo
      {
        // Only track nodesJson and canvasSettings in history
        partialize: (state): TrackedPageEditorState => ({
          nodesJson: state.nodesJson,
          canvasSettings: state.canvasSettings,
        }),
        // Limit history to 50 states to prevent memory issues
        limit: 50,
        // Use reference equality first (fast path — immer gives new refs on change)
        // Only fall back to deep comparison when refs differ but content might be the same
        equality: (pastState, currentState) =>
          (pastState.nodesJson === currentState.nodesJson ||
            areNodesDeepEqual(pastState.nodesJson, currentState.nodesJson)) &&
          pastState.canvasSettings === currentState.canvasSettings,
        // Throttle history updates for better performance
        // This prevents saving a new history entry on every keystroke
        handleSet: (handleSet) => {
          let timeoutId: ReturnType<typeof setTimeout> | null = null;
          let lastArgs: Parameters<typeof handleSet> | null = null;

          return (...args: Parameters<typeof handleSet>) => {
            lastArgs = args;
            if (timeoutId === null) {
              // Execute immediately on first call
              handleSet(...args);
              timeoutId = setTimeout(() => {
                timeoutId = null;
                // If there were more updates, apply the last one
                if (lastArgs && lastArgs !== args) {
                  handleSet(...lastArgs);
                }
              }, 300);
            }
          };
        },
      },
    ),
  ),
);

/**
 * Debounced draft save function
 * Prevents excessive localStorage writes on rapid changes
 */
let draftSaveTimeoutId: ReturnType<typeof setTimeout> | null = null;
function debouncedSaveDraft(pageId: string, nodes: PageNode[]) {
  if (draftSaveTimeoutId) {
    clearTimeout(draftSaveTimeoutId);
  }
  draftSaveTimeoutId = setTimeout(() => {
    saveDraft(pageId, nodes);
    draftSaveTimeoutId = null;
  }, 500);
}

/**
 * Subscribe to store changes to auto-save drafts
 * Saves draft to localStorage when:
 * - isDirty is true
 * - There's a current page
 *
 * PERFORMANCE: Uses debounced save to prevent JSON.stringify on every keystroke
 */
usePageEditorStore.subscribe(
  (state) => ({
    isDirty: state.isDirty,
    nodesJson: state.nodesJson,
    currentPageId: state.currentPageId,
  }),
  ({ isDirty, nodesJson, currentPageId }) => {
    if (
      isDirty &&
      currentPageId &&
      nodesJson.length > 0 &&
      usePageEditorStore.getState().syncMode === "rest"
    ) {
      debouncedSaveDraft(currentPageId, nodesJson);
    }
  },
  {
    equalityFn: (a, b) =>
      a.isDirty === b.isDirty && a.currentPageId === b.currentPageId && a.nodesJson === b.nodesJson,
  },
);
