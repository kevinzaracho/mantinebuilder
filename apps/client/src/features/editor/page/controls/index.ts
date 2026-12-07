/**
 * Prop Controls Index
 *
 * Export all prop controls for use in the PageEditorInspector.
 */

export { BooleanPropControl, type BooleanPropControlProps } from "./BooleanPropControl";
export { BorderPropControl, type BorderPropControlProps } from "./BorderPropControl";
export { ColorPropControl, type ColorPropControlProps } from "./ColorPropControl";
export {
  ComboboxDataPropControl,
  type ComboboxData,
  type ComboboxOption,
} from "./ComboboxDataPropControl";
export { FlexPropControl } from "./FlexPropControl";
export { FontFamilyPropControl, type FontFamilyPropControlProps } from "./FontFamilyPropControl";
export { FontSizePropControl, type FontSizePropControlProps } from "./FontSizePropControl";
export {
  GradientPropControl,
  type GradientPropControlProps,
  type GradientValue,
} from "./GradientPropControl";
export { IconPropControl } from "./IconPropControl";
export { IconSizePropControl } from "./IconSizePropControl";
export { NumberPropControl, type NumberPropControlProps } from "./NumberPropControl";
export { NumberSelectPropControl } from "./NumberSelectPropControl";
export { OpacityPropControl, type OpacityPropControlProps } from "./OpacityPropControl";
export { PositionPropControl, type PositionPropControlProps } from "./PositionPropControl";
export { ReactNodePropControl } from "./ReactNodePropControl";
export { SelectPropControl, type SelectPropControlProps } from "./SelectPropControl";
export { SizePropControl, type SizePropControlProps } from "./SizePropControl";
export { SizingPropControl, type SizingPropControlProps } from "./SizingPropControl";
export { SlotPropControl } from "./SlotPropControl";
export { SpacingPropControl, type SpacingPropControlProps } from "./SpacingPropControl";
export { StringPropControl, type StringPropControlProps } from "./StringPropControl";

// Styles API controls
export { StylePropControl, type StylePropControlProps } from "./StylePropControl";
export { ClassNamesPropControl, type ClassNamesPropControlProps } from "./ClassNamesPropControl";
export { StylesPropControl, type StylesPropControlProps } from "./StylesPropControl";
export {
  CssVariablesPropControl,
  type CssVariablesPropControlProps,
} from "./CssVariablesPropControl";

// Lazy-loaded controls for code-splitting (use these to reduce bundle size)
export { IconPropControlLazy, SlotPropControlLazy } from "./LazyIconControls";

export type { SlotValue } from "./SlotPropControl";
export type { SlotValue as ReactNodeSlotValue } from "./ReactNodePropControl";
