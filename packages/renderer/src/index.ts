/**
 * @mantinebuilder/renderer
 *
 * Shared renderer package for Mantine Builder.
 * Used by both the main client app and the preview app.
 *
 * This package contains:
 * - Page renderer (JSON to React components)
 * - Mantine components map
 * - Safe wrappers for compound components
 * - Required props validation
 * - Default props
 * - Tabler icons utilities
 * - Font loading utilities
 */

// Page renderer
export {
  renderPage,
  renderPageNode,
  convertElementNodeToPageNode,
  type PageRendererOptions,
} from "./page-renderer";

// Mantine components
export {
  mantineComponentsMap,
  componentCategories,
  isValidComponentType,
  getComponent,
} from "./mantine-components";

// Safe wrappers
export {
  isCompoundParent,
  isCompoundChild,
  getRequiredChildren,
  getValidParents,
  requiresRefChild,
  getComponentChildRequirements,
} from "./safe-wrappers";

// Required props
export {
  getRequiredProps,
  hasRequiredProps,
  fillRequiredProps,
  requiredPropsMap,
  type RequiredPropDefinition,
} from "./required-props";

// Default props
export {
  getDefaultPropsForType,
  getDefaultChildrenForType,
  createNodeWithDefaults,
} from "./default-props";

// Tabler icons
export {
  getTablerIcon,
  isValidTablerIcon,
  tablerIconNames,
  popularIcons,
  defaultIconName,
  type TablerIconComponent,
} from "./tabler-icons";

// TablerIcon component
export { TablerIcon, type TablerIconProps } from "./components/TablerIcon";

// Font utilities
export { usePageFonts } from "./fonts/use-page-fonts";
export type { TypeFontSource, TypeFontFromList } from "./fonts/types";

// Theme utilities
export { useInjectCornerShape } from "./theme/use-inject-corner-shape";

// Canvas Bridge (iframe communication protocol)
export {
  sendToCanvas,
  sendToParent,
  onBridgeMessage,
  isBridgeMessage,
  wrapMessage,
  type ParentToCanvasMessage,
  type CanvasToParentMessage,
  type BridgeMessage,
} from "./canvas-bridge";
