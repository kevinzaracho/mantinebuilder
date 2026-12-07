/**
 * Mantine Styles API Registry
 *
 * Maps each Mantine component to its Styles API selectors and CSS variables.
 * This data is extracted from Mantine's TypeScript definitions and provides
 * the foundation for the Styles API editor in the visual builder.
 *
 * Three Mantine styling concepts supported:
 *
 * 1. `style` prop - Inline styles on the root element (React CSSProperties)
 * 2. `classNames` - Map of selector → CSS class names (e.g., { root: "my-class", label: "my-class" })
 * 3. `styles` - Map of selector → inline style objects (e.g., { root: { color: "red" }, label: { fontSize: 20 } })
 * 4. `vars` - Map of selector → CSS variable overrides (e.g., { root: { "--button-bg": "red" } })
 *
 * @see https://mantine.dev/styles/styles-api/
 * @see https://mantine.dev/styles/style/
 * @see https://mantine.dev/styles/style-props/
 */

export interface ComponentStylesApiInfo {
  /** Styles API selectors (inner element names that can be targeted) */
  selectors: string[];
  /** CSS variables per selector that can be overridden */
  cssVariables?: Record<string, string[]>;
}

/**
 * Complete registry of Styles API info for all Mantine components.
 * Keys match the component type names used in mantineComponentsMap.
 */
export const componentStylesApiMap: Record<string, ComponentStylesApiInfo> = {
  // Layout
  AspectRatio: {
    selectors: ["root"],
    cssVariables: { root: ["--ar-ratio"] },
  },
  Center: {
    selectors: ["root"],
  },
  Container: {
    selectors: ["root"],
    cssVariables: { root: ["--container-size"] },
  },
  Flex: {
    selectors: ["root"],
  },
  Grid: {
    selectors: ["root", "col", "inner", "container"],
    cssVariables: { root: ["--grid-justify", "--grid-align", "--grid-overflow"] },
  },
  Group: {
    selectors: ["root"],
    cssVariables: {
      root: [
        "--group-gap",
        "--group-align",
        "--group-justify",
        "--group-wrap",
        "--group-child-width",
      ],
    },
  },
  SimpleGrid: {
    selectors: ["root", "container"],
  },
  Stack: {
    selectors: ["root"],
    cssVariables: { root: ["--stack-gap", "--stack-align", "--stack-justify"] },
  },

  // Inputs
  AngleSlider: {
    selectors: ["root", "thumb", "label", "marks", "mark"],
    cssVariables: { root: ["--slider-size", "--thumb-size"] },
  },
  Checkbox: {
    selectors: ["icon", "inner", "input"],
    cssVariables: {
      root: ["--checkbox-size", "--checkbox-radius", "--checkbox-color", "--checkbox-icon-color"],
    },
  },
  Chip: {
    selectors: ["root", "input", "iconWrapper", "checkIcon", "label"],
    cssVariables: {
      root: [
        "--chip-fz",
        "--chip-size",
        "--chip-icon-size",
        "--chip-padding",
        "--chip-checked-padding",
        "--chip-radius",
        "--chip-bg",
        "--chip-hover",
        "--chip-color",
        "--chip-bd",
        "--chip-spacing",
      ],
    },
  },
  ColorInput: {
    selectors: ["dropdown", "eyeDropperButton", "eyeDropperIcon", "colorPreview"],
    cssVariables: {
      eyeDropperIcon: ["--ci-eye-dropper-icon-size"],
      colorPreview: ["--ci-preview-size"],
    },
  },
  ColorPicker: {
    selectors: [
      "wrapper",
      "preview",
      "body",
      "sliders",
      "slider",
      "sliderOverlay",
      "thumb",
      "saturation",
      "saturationOverlay",
      "swatches",
      "swatch",
    ],
    cssVariables: {
      wrapper: [
        "--cp-preview-size",
        "--cp-width",
        "--cp-body-spacing",
        "--cp-swatch-size",
        "--cp-thumb-size",
        "--cp-saturation-height",
      ],
    },
  },
  Fieldset: {
    selectors: ["root", "legend"],
  },
  Input: {
    selectors: ["input", "wrapper", "section"],
    cssVariables: {
      wrapper: [
        "--input-height",
        "--input-fz",
        "--input-radius",
        "--input-left-section-width",
        "--input-right-section-width",
        "--input-left-section-pointer-events",
        "--input-right-section-pointer-events",
        "--input-padding-y",
        "--input-margin-top",
        "--input-margin-bottom",
      ],
    },
  },
  JsonInput: {
    selectors: ["input", "wrapper", "section"],
    cssVariables: { wrapper: ["--input-height", "--input-fz", "--input-radius"] },
  },
  NativeSelect: {
    selectors: ["input", "wrapper", "section"],
    cssVariables: { wrapper: ["--input-height", "--input-fz", "--input-radius"] },
  },
  NumberInput: {
    selectors: ["controls", "control"],
    cssVariables: { controls: ["--ni-chevron-size"] },
  },
  PasswordInput: {
    selectors: ["root", "visibilityToggle", "innerInput"],
    cssVariables: { root: ["--psi-icon-size", "--psi-button-size"] },
  },
  PinInput: {
    selectors: ["root", "pinInput", "input"],
    cssVariables: { root: ["--pin-input-size"] },
  },
  Radio: {
    selectors: ["inner", "radio", "icon"],
    cssVariables: {
      root: [
        "--radio-size",
        "--radio-radius",
        "--radio-color",
        "--radio-icon-color",
        "--radio-icon-size",
      ],
    },
  },
  Rating: {
    selectors: ["root", "starSymbol", "input", "label", "symbolBody", "symbolGroup"],
    cssVariables: { root: ["--rating-size", "--rating-color"] },
  },
  SegmentedControl: {
    selectors: ["root", "input", "label", "control", "indicator", "innerLabel"],
    cssVariables: {
      root: [
        "--sc-radius",
        "--sc-color",
        "--sc-font-size",
        "--sc-padding",
        "--sc-shadow",
        "--sc-transition-duration",
        "--sc-transition-timing-function",
      ],
    },
  },
  Slider: {
    selectors: [
      "root",
      "track",
      "bar",
      "thumb",
      "trackContainer",
      "mark",
      "markLabel",
      "markWrapper",
    ],
  },
  RangeSlider: {
    selectors: [
      "root",
      "track",
      "bar",
      "thumb",
      "trackContainer",
      "mark",
      "markLabel",
      "markWrapper",
    ],
  },
  Switch: {
    selectors: ["root", "track", "trackLabel", "thumb", "input"],
    cssVariables: {
      root: [
        "--switch-radius",
        "--switch-height",
        "--switch-width",
        "--switch-thumb-size",
        "--switch-label-font-size",
        "--switch-track-label-padding",
        "--switch-color",
      ],
    },
  },
  Textarea: {
    selectors: ["input", "wrapper", "section"],
    cssVariables: { wrapper: ["--input-height", "--input-fz", "--input-radius"] },
  },
  TextInput: {
    selectors: ["input", "wrapper", "section"],
    cssVariables: { wrapper: ["--input-height", "--input-fz", "--input-radius"] },
  },
  FileInput: {
    selectors: ["input", "wrapper", "section"],
    cssVariables: { wrapper: ["--input-height", "--input-fz", "--input-radius"] },
  },

  // Combobox
  Autocomplete: {
    selectors: [
      "input",
      "wrapper",
      "section",
      "options",
      "dropdown",
      "option",
      "empty",
      "group",
      "groupLabel",
    ],
  },
  Combobox: {
    selectors: [
      "options",
      "dropdown",
      "option",
      "search",
      "empty",
      "footer",
      "header",
      "group",
      "groupLabel",
    ],
  },
  MultiSelect: {
    selectors: ["pill", "pillsList", "inputField"],
  },
  Pill: {
    selectors: ["root", "label", "remove"],
    cssVariables: { root: ["--pill-fz", "--pill-radius", "--pill-height"] },
  },
  Select: {
    selectors: [
      "input",
      "wrapper",
      "section",
      "options",
      "dropdown",
      "option",
      "empty",
      "group",
      "groupLabel",
    ],
  },
  TagsInput: {
    selectors: ["pill", "pillsList", "inputField"],
  },

  // Buttons
  ActionIcon: {
    selectors: ["root", "loader", "icon"],
    cssVariables: {
      root: [
        "--ai-radius",
        "--ai-size",
        "--ai-bg",
        "--ai-hover",
        "--ai-hover-color",
        "--ai-color",
        "--ai-bd",
      ],
    },
  },
  Button: {
    selectors: ["root", "inner", "loader", "section", "label"],
    cssVariables: {
      root: [
        "--button-justify",
        "--button-height",
        "--button-padding-x",
        "--button-fz",
        "--button-radius",
        "--button-bg",
        "--button-hover",
        "--button-hover-color",
        "--button-color",
        "--button-bd",
      ],
    },
  },
  CloseButton: {
    selectors: ["root"],
    cssVariables: { root: ["--cb-icon-size", "--cb-size", "--cb-radius"] },
  },
  UnstyledButton: {
    selectors: ["root"],
  },

  // Navigation
  Anchor: {
    selectors: ["root"],
  },
  Breadcrumbs: {
    selectors: ["root", "separator", "breadcrumb"],
    cssVariables: { root: ["--bc-separator-margin"] },
  },
  Burger: {
    selectors: ["root", "burger"],
    cssVariables: {
      root: [
        "--burger-color",
        "--burger-size",
        "--burger-line-size",
        "--burger-transition-duration",
        "--burger-transition-timing-function",
      ],
    },
  },
  NavLink: {
    selectors: [
      "root",
      "section",
      "body",
      "label",
      "description",
      "chevron",
      "collapse",
      "children",
    ],
    cssVariables: { root: ["--nl-color", "--nl-bg", "--nl-hover"], children: ["--nl-offset"] },
  },
  Pagination: {
    selectors: ["root", "control", "dots"],
  },
  Stepper: {
    selectors: [
      "root",
      "separator",
      "steps",
      "content",
      "step",
      "stepLoader",
      "verticalSeparator",
      "stepWrapper",
      "stepIcon",
      "stepCompletedIcon",
      "stepBody",
      "stepLabel",
      "stepDescription",
    ],
    cssVariables: {
      root: [
        "--stepper-color",
        "--stepper-icon-color",
        "--stepper-icon-size",
        "--stepper-content-padding",
        "--stepper-radius",
        "--stepper-fz",
        "--stepper-spacing",
      ],
    },
  },
  TableOfContents: {
    selectors: ["root", "control"],
    cssVariables: {
      root: ["--toc-bg", "--toc-color", "--toc-size", "--toc-depth-offset", "--toc-radius"],
    },
  },
  Tabs: {
    selectors: ["root"],
    cssVariables: { root: ["--tabs-color", "--tabs-radius"] },
  },
  Tree: {
    selectors: ["root", "node", "subtree", "label"],
    cssVariables: { root: ["--level-offset"] },
  },

  // Feedback
  Alert: {
    selectors: ["root", "body", "label", "title", "icon", "wrapper", "message", "closeButton"],
    cssVariables: { root: ["--alert-radius", "--alert-bg", "--alert-color", "--alert-bd"] },
  },
  Loader: {
    selectors: ["root"],
    cssVariables: { root: ["--loader-size", "--loader-color"] },
  },
  Notification: {
    selectors: ["root", "icon", "loader", "body", "title", "description", "closeButton"],
    cssVariables: { root: ["--notification-radius", "--notification-color"] },
  },
  Progress: {
    selectors: ["root", "section", "label"],
  },
  RingProgress: {
    selectors: ["root", "svg", "label", "curve"],
    cssVariables: { root: ["--rp-size", "--rp-label-offset", "--rp-transition-duration"] },
  },
  SemiCircleProgress: {
    selectors: ["root", "svg", "emptySegment", "filledSegment", "label"],
    cssVariables: {
      root: [
        "--scp-filled-segment-color",
        "--scp-empty-segment-color",
        "--scp-rotation",
        "--scp-transition-duration",
        "--scp-thickness",
      ],
    },
  },
  Skeleton: {
    selectors: ["root"],
    cssVariables: { root: ["--skeleton-width", "--skeleton-height", "--skeleton-radius"] },
  },

  // Overlays
  Affix: {
    selectors: ["root"],
    cssVariables: {
      root: ["--affix-z-index", "--affix-top", "--affix-left", "--affix-bottom", "--affix-right"],
    },
  },
  Dialog: {
    selectors: ["root", "closeButton"],
    cssVariables: { root: ["--dialog-size"] },
  },
  Drawer: {
    selectors: ["body", "header", "title", "overlay", "root", "content", "close", "inner"],
  },
  FloatingIndicator: {
    selectors: ["root"],
    cssVariables: { root: ["--transition-duration"] },
  },
  HoverCard: {
    selectors: ["dropdown", "arrow", "overlay"],
  },
  LoadingOverlay: {
    selectors: ["root", "loader", "overlay"],
    cssVariables: { root: ["--lo-z-index"] },
  },
  Menu: {
    selectors: ["item", "itemLabel", "itemSection", "label", "divider", "chevron"],
  },
  Modal: {
    selectors: ["body", "header", "title", "overlay", "root", "content", "close", "inner"],
  },
  Overlay: {
    selectors: ["root"],
    cssVariables: {
      root: ["--overlay-bg", "--overlay-filter", "--overlay-radius", "--overlay-z-index"],
    },
  },
  Popover: {
    selectors: ["dropdown", "arrow", "overlay"],
    cssVariables: { dropdown: ["--popover-radius", "--popover-shadow"] },
  },
  Tooltip: {
    selectors: ["tooltip", "arrow"],
  },

  // Data Display
  Accordion: {
    selectors: [
      "root",
      "content",
      "item",
      "panel",
      "icon",
      "chevron",
      "label",
      "itemTitle",
      "control",
    ],
    cssVariables: {
      root: ["--accordion-transition-duration", "--accordion-chevron-size", "--accordion-radius"],
    },
  },
  Avatar: {
    selectors: ["root", "placeholder", "image"],
    cssVariables: {
      root: ["--avatar-size", "--avatar-radius", "--avatar-bg", "--avatar-color", "--avatar-bd"],
    },
  },
  BackgroundImage: {
    selectors: ["root"],
    cssVariables: { root: ["--bi-radius"] },
  },
  Badge: {
    selectors: ["root", "section", "label"],
    cssVariables: {
      root: [
        "--badge-height",
        "--badge-padding-x",
        "--badge-fz",
        "--badge-radius",
        "--badge-bg",
        "--badge-color",
        "--badge-bd",
        "--badge-dot-color",
      ],
    },
  },
  Card: {
    selectors: ["root", "section"],
    cssVariables: { root: ["--card-padding"] },
  },
  ColorSwatch: {
    selectors: ["root", "alphaOverlay", "shadowOverlay", "colorOverlay", "childrenOverlay"],
    cssVariables: { root: ["--cs-radius", "--cs-size"] },
  },
  Image: {
    selectors: ["root"],
    cssVariables: { root: ["--image-radius", "--image-object-fit"] },
  },
  Indicator: {
    selectors: ["root", "indicator"],
    cssVariables: {
      root: [
        "--indicator-color",
        "--indicator-text-color",
        "--indicator-size",
        "--indicator-radius",
        "--indicator-z-index",
      ],
    },
  },
  Kbd: {
    selectors: ["root"],
    cssVariables: { root: ["--kbd-fz"] },
  },
  NumberFormatter: {
    selectors: ["root"],
  },
  Spoiler: {
    selectors: ["root", "control", "content"],
    cssVariables: { root: ["--spoiler-transition-duration"] },
  },
  ThemeIcon: {
    selectors: ["root"],
    cssVariables: { root: ["--ti-radius", "--ti-size", "--ti-bg", "--ti-color", "--ti-bd"] },
  },
  Timeline: {
    selectors: ["root"],
    cssVariables: {
      root: ["--tl-line-width", "--tl-bullet-size", "--tl-color", "--tl-icon-color", "--tl-radius"],
    },
  },

  // Typography
  Blockquote: {
    selectors: ["root", "icon", "cite"],
    cssVariables: {
      root: ["--bq-bg-light", "--bq-bg-dark", "--bq-bd", "--bq-icon-size", "--bq-radius"],
    },
  },
  Code: {
    selectors: ["root"],
    cssVariables: { root: ["--code-bg"] },
  },
  Highlight: {
    selectors: ["root"],
  },
  List: {
    selectors: ["root"],
    cssVariables: { root: ["--list-fz", "--list-lh", "--list-spacing"] },
  },
  Mark: {
    selectors: ["root"],
    cssVariables: { root: ["--mark-bg-dark", "--mark-bg-light"] },
  },
  Table: {
    selectors: ["table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption"],
    cssVariables: {
      table: [
        "--table-layout",
        "--table-border-color",
        "--table-caption-side",
        "--table-horizontal-spacing",
        "--table-vertical-spacing",
        "--table-striped-color",
        "--table-highlight-on-hover-color",
        "--table-sticky-header-offset",
      ],
    },
  },
  Text: {
    selectors: ["root"],
    cssVariables: { root: ["--text-gradient", "--text-line-clamp", "--text-fz", "--text-lh"] },
  },
  Title: {
    selectors: ["root"],
    cssVariables: {
      root: ["--title-fw", "--title-lh", "--title-fz", "--title-line-clamp", "--title-text-wrap"],
    },
  },

  // Miscellaneous
  Box: {
    selectors: ["root"],
  },
  Collapse: {
    selectors: ["root"],
  },
  Divider: {
    selectors: ["root", "label"],
    cssVariables: { root: ["--divider-color", "--divider-border-style", "--divider-size"] },
  },
  Paper: {
    selectors: ["root"],
    cssVariables: { root: ["--paper-radius", "--paper-shadow"] },
  },
  ScrollArea: {
    selectors: ["root", "viewport", "scrollbar", "thumb", "corner", "content"],
    cssVariables: { root: ["--scrollarea-scrollbar-size"] },
  },
  VisuallyHidden: {
    selectors: ["root"],
  },
};

/**
 * Get Styles API info for a component type.
 * Returns undefined if the component has no Styles API.
 */
export function getComponentStylesApi(componentType: string): ComponentStylesApiInfo | undefined {
  return componentStylesApiMap[componentType];
}

/**
 * Get the list of Styles API selectors for a component.
 * Returns an empty array if the component has no Styles API.
 */
export function getComponentSelectors(componentType: string): string[] {
  return componentStylesApiMap[componentType]?.selectors ?? [];
}

/**
 * Get CSS variables available for a specific selector of a component.
 * Returns an empty array if no CSS variables are available.
 */
export function getComponentCssVariables(componentType: string, selector: string): string[] {
  return componentStylesApiMap[componentType]?.cssVariables?.[selector] ?? [];
}

/**
 * Get all CSS variables for a component (all selectors combined).
 */
export function getAllComponentCssVariables(componentType: string): Record<string, string[]> {
  return componentStylesApiMap[componentType]?.cssVariables ?? {};
}

/**
 * Check if a component supports the Styles API.
 */
export function hasStylesApi(componentType: string): boolean {
  return componentType in componentStylesApiMap;
}
