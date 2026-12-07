import { useEffect } from "react";

const CORNER_SHAPE_STYLE_ID = "mantinebuilder-corner-shape-global";

/**
 * Hook to inject global CSS for corner-shape property.
 * This applies the corner-shape to all elements with border-radius.
 *
 * @param cornerShape - The corner-shape value (round, squircle, bevel, scoop, notch, or superellipse(n))
 */
export function useInjectCornerShape(cornerShape: string | undefined) {
  useEffect(() => {
    // Remove existing style if any
    const existingStyle = document.getElementById(CORNER_SHAPE_STYLE_ID);
    if (existingStyle) {
      existingStyle.remove();
    }

    // If no corner-shape or it's the default, don't inject anything
    if (!cornerShape || cornerShape === "round") {
      return;
    }

    // Create and inject the style
    const style = document.createElement("style");
    style.id = CORNER_SHAPE_STYLE_ID;
    style.textContent = `
      /* Global Corner Shape - Applied by Mantine Builder Theme */
      /* This targets all elements that have a border-radius set */
      
      /* Apply to common Mantine components */
      .mantine-Paper-root,
      .mantine-Card-root,
      .mantine-Button-root,
      .mantine-ActionIcon-root,
      .mantine-Badge-root,
      .mantine-Alert-root,
      .mantine-Avatar-root,
      .mantine-Checkbox-input,
      .mantine-Radio-radio,
      .mantine-Switch-track,
      .mantine-Tooltip-tooltip,
      .mantine-Popover-dropdown,
      .mantine-Menu-dropdown,
      .mantine-Modal-content,
      .mantine-Drawer-content,
      .mantine-Notification-root,
      .mantine-Indicator-indicator,
      .mantine-ThemeIcon-root,
      .mantine-ColorSwatch-root,
      .mantine-Skeleton-root,
      .mantine-Spoiler-root,
      .mantine-Blockquote-root,
      .mantine-Code-root,
      .mantine-Kbd-root,
      .mantine-Mark-root,
      .mantine-Pill-root,
      .mantine-Progress-root,
      .mantine-Progress-section,
      .mantine-RingProgress-root,
      .mantine-SegmentedControl-root,
      .mantine-SegmentedControl-indicator,
      .mantine-Slider-thumb,
      .mantine-Slider-track,
      .mantine-Slider-bar,
      .mantine-Stepper-stepIcon,
      .mantine-Tabs-tab,
      .mantine-Timeline-itemBullet,
      .mantine-Image-root,
      .mantine-BackgroundImage-root,
      .mantine-Dropzone-root,
      .mantine-FileButton-root,
      .mantine-Input-input,
      .mantine-InputWrapper-root,
      .mantine-Select-input,
      .mantine-MultiSelect-input,
      .mantine-Textarea-input,
      .mantine-NumberInput-input,
      .mantine-PasswordInput-input,
      .mantine-TextInput-input,
      .mantine-DateInput-input,
      .mantine-DatePickerInput-input,
      .mantine-ColorInput-input,
      .mantine-Chip-label,
      .mantine-Combobox-dropdown,
      .mantine-Autocomplete-dropdown,
      .mantine-TagsInput-input,
      .mantine-PinInput-input,
      .mantine-Rating-root,
      .mantine-Spotlight-content,
      .mantine-NavLink-root,
      .mantine-Pagination-control,
      .mantine-Table-root,
      .mantine-HoverCard-dropdown,
      [data-mantine-color-scheme] [style*="border-radius"],
      [class*="mantine-"][style*="border-radius"] {
        corner-shape: ${cornerShape};
      }

      /* CSS custom property for use in custom components */
      :root {
        --mantinebuilder-corner-shape: ${cornerShape};
      }

      /* Utility class for applying corner shape */
      .mantinebuilder-corner-shape {
        corner-shape: ${cornerShape};
      }

      /* Apply to elements with Mantine radius variables */
      [style*="--mantine-radius"] {
        corner-shape: ${cornerShape};
      }
    `;

    document.head.appendChild(style);

    // Cleanup on unmount or value change
    return () => {
      const styleToRemove = document.getElementById(CORNER_SHAPE_STYLE_ID);
      if (styleToRemove) {
        styleToRemove.remove();
      }
    };
  }, [cornerShape]);
}
