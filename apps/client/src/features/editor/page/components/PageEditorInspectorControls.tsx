/**
 * Maps a prop definition to its control. One switch, so every prop type has one editor.
 */

import type { PropDefinition } from "@features/pages/mantine-props";
import {
  BooleanPropControl,
  BorderPropControl,
  ColorPropControl,
  ComboboxDataPropControl,
  FlexPropControl,
  FontFamilyPropControl,
  FontSizePropControl,
  GradientPropControl,
  IconPropControlLazy,
  IconSizePropControl,
  NumberPropControl,
  NumberSelectPropControl,
  OpacityPropControl,
  PositionPropControl,
  ReactNodePropControl,
  SelectPropControl,
  SizePropControl,
  SizingPropControl,
  SpacingPropControl,
  StringPropControl,
  type ComboboxData,
  type GradientValue,
  type SlotValue,
} from "../controls";

export interface PropControlProps {
  prop: PropDefinition;
  /** The value that applies to the current breakpoint. */
  value: unknown;
  onChange: (value: unknown) => void;
  onPreview?: (value: unknown) => void;
  onClearPreview?: () => void;
  /** Node the prop belongs to. Text controls reset their draft when it changes. */
  nodeId?: string;
}

/** Renders the editor for one prop. Labels and descriptions come from the prop definition. */
export function PropControl({
  prop,
  value,
  onChange,
  onPreview,
  onClearPreview,
  nodeId,
}: PropControlProps) {
  const handleChange = (v: unknown) => onChange(v);
  const handlePreview = (v: unknown) => onPreview?.(v);
  const common = { label: prop.label, description: prop.description };

  switch (prop.type) {
    case "children":
    case "string":
      return (
        <StringPropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          multiline={prop.name === "children"}
          nodeId={nodeId}
        />
      );

    case "number":
      return (
        <NumberPropControl
          {...common}
          value={value as number | undefined}
          onChange={handleChange}
        />
      );

    case "opacity":
      return (
        <OpacityPropControl
          {...common}
          value={value as number | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: number | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "boolean":
      return (
        <BooleanPropControl
          {...common}
          value={value as boolean | undefined}
          onChange={handleChange}
        />
      );

    case "color":
      return (
        <ColorPropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: string | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "border":
      return (
        <BorderPropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: string | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "size":
      return (
        <SizePropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: string | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "sizing":
      return (
        <SizingPropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: string | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "position":
      return (
        <PositionPropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: string | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "fontSize":
      return (
        <FontSizePropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: string | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "flex":
      return (
        <FlexPropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: string | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "spacing":
      return (
        <SpacingPropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: string | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "fontFamily":
      return (
        <FontFamilyPropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: string | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "select":
    case "breakpoint":
      return (
        <SelectPropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          options={prop.options ?? []}
        />
      );

    case "numberSelect":
      return (
        <NumberSelectPropControl
          {...common}
          value={value as number | undefined}
          onChange={handleChange}
          options={prop.numberOptions ?? []}
        />
      );

    case "icon":
      return (
        <IconPropControlLazy
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
        />
      );

    case "iconSize":
      return (
        <IconSizePropControl
          {...common}
          value={value as string | undefined}
          onChange={handleChange}
          options={prop.options}
        />
      );

    case "slot":
      return (
        <ReactNodePropControl
          {...common}
          value={value as SlotValue | undefined}
          onChange={handleChange}
        />
      );

    case "gradient":
      return (
        <GradientPropControl
          {...common}
          value={value as GradientValue | undefined}
          onChange={handleChange}
          onPreview={handlePreview as (v: GradientValue | undefined) => void}
          onClearPreview={onClearPreview}
        />
      );

    case "comboboxData":
      return (
        <ComboboxDataPropControl
          {...common}
          value={value as ComboboxData | undefined}
          onChange={handleChange}
        />
      );

    default:
      return (
        <StringPropControl
          {...common}
          value={String((value ?? "") as string | number | boolean)}
          onChange={handleChange}
        />
      );
  }
}
