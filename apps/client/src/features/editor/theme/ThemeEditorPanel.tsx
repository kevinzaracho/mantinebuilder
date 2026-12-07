import {
  ActionIcon,
  Box,
  Button,
  Collapse,
  Group,
  Paper,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import {
  IconChevronDown,
  type IconProps,
  IconDevices,
  IconHandClick,
  IconInnerShadowBottomRight,
  IconLetterCase,
  IconPalette,
  IconRotateClockwise,
  IconRulerMeasure,
  IconSettings,
} from "@tabler/icons-react";
import { useMemo, type ComponentType } from "react";
import { useTranslation } from "react-i18next";

import { useThemeEditorContext } from "./hooks/useThemeEditorContext";
import { MANTINE_DEFAULTS } from "./lib/theme-io";
import {
  matchThemeControls,
  resetPatchForSection,
  sectionDiffers,
  THEME_CONTROLS,
  THEME_SECTIONS,
  type ThemeSection,
} from "./lib/theme-sections";

// Colors
import { AutoContrastControl } from "./controls/colors/AutoContrastControl";
import { BlackControl } from "./controls/colors/BlackControl";
import { ColorsControl } from "./controls/colors/ColorsControl";
import { DefaultGradientControl } from "./controls/colors/DefaultGradientControl";
import { LuminanceThresholdControl } from "./controls/colors/LuminanceThresholdControl";
import { PrimaryColorControl } from "./controls/colors/PrimaryColorControl";
import { PrimaryShadeControl } from "./controls/colors/PrimaryShadeControl";
import { WhiteControl } from "./controls/colors/WhiteControl";

// Typography
import { FontFamilyControl } from "./controls/typography/FontFamilyControl";
import { FontFamilyMonospaceControl } from "./controls/typography/FontFamilyMonospaceControl";
import { HeadingsFontFamilyControl } from "./controls/typography/HeadingsFontFamilyControl";
import { HeadingsFontWeightControl } from "./controls/typography/HeadingsFontWeightControl";
import { HeadingSizesControl } from "./controls/typography/HeadingSizesControl";
import { HeadingsTextWrapControl } from "./controls/typography/HeadingsTextWrapControl";

// Spacing, radius and sizes
import { FontSizesControl } from "./controls/spacing-sizing/FontSizesControl";
import { LineHeightsControl } from "./controls/spacing-sizing/LineHeightsControl";
import { ScaleControl } from "./controls/spacing-sizing/ScaleControl";
import { SpacingControl } from "./controls/spacing-sizing/SpacingControl";
import { CornerShapeControl } from "./controls/borders-shadows/CornerShapeControl";
import { DefaultRadiusControl } from "./controls/borders-shadows/DefaultRadiusControl";
import { RadiusControl } from "./controls/borders-shadows/RadiusControl";
import { ShadowsControl } from "./controls/borders-shadows/ShadowsControl";

// Breakpoints, interaction and other settings
import { BreakpointsControl } from "./controls/breakpoints-responsiveness/BreakpointsControl";
import { RespectReducedMotionControl } from "./controls/breakpoints-responsiveness/RespectReducedMotionControl";
import { CursorTypeControl } from "./controls/interaction/CursorTypeControl";
import { FocusRingControl } from "./controls/interaction/FocusRingControl";
import { FontSmoothingControl } from "./controls/other-settings/FontSmoothingControl";

/** Each control id from the section registry, mapped to the component that renders it. */
const CONTROL_COMPONENTS: Record<string, ComponentType> = {
  white: WhiteControl,
  black: BlackControl,
  palette: ColorsControl,
  "primary-color": PrimaryColorControl,
  "primary-shade": PrimaryShadeControl,
  "auto-contrast": AutoContrastControl,
  "luminance-threshold": LuminanceThresholdControl,
  "default-gradient": DefaultGradientControl,
  "font-family": FontFamilyControl,
  "font-family-monospace": FontFamilyMonospaceControl,
  "headings-font": HeadingsFontFamilyControl,
  "headings-weight": HeadingsFontWeightControl,
  "headings-wrap": HeadingsTextWrapControl,
  "heading-sizes": HeadingSizesControl,
  "font-sizes": FontSizesControl,
  "line-heights": LineHeightsControl,
  scale: ScaleControl,
  spacing: SpacingControl,
  radius: RadiusControl,
  "default-radius": DefaultRadiusControl,
  "corner-shape": CornerShapeControl,
  shadows: ShadowsControl,
  breakpoints: BreakpointsControl,
  "focus-ring": FocusRingControl,
  cursor: CursorTypeControl,
  "reduced-motion": RespectReducedMotionControl,
  "font-smoothing": FontSmoothingControl,
};

export const THEME_SECTION_ICONS: Record<ThemeSection, ComponentType<IconProps>> = {
  colors: IconPalette,
  typography: IconLetterCase,
  "spacing-radius": IconRulerMeasure,
  shadows: IconInnerShadowBottomRight,
  breakpoints: IconDevices,
  components: IconHandClick,
  other: IconSettings,
};

/** DOM id of a section, used by the section navigation to scroll to it. */
export function themeSectionDomId(section: ThemeSection): string {
  return `theme-section-${section}`;
}

interface ThemeEditorPanelProps {
  query: string;
  onClearSearch: () => void;
}

export function ThemeEditorPanel({ query, onClearSearch }: ThemeEditorPanelProps) {
  const { t } = useTranslation("themeEditor");
  const { themeData, updateTheme, readOnly, isExpanded, toggleSection } = useThemeEditorContext();
  const searching = query.trim().length > 0;

  const matches = useMemo(
    () =>
      matchThemeControls(
        query,
        THEME_CONTROLS.map((control) => ({
          id: control.id,
          texts: [t(`sections.${control.section}`), ...control.keywords],
        })),
      ),
    [query, t],
  );

  const visibleSections = THEME_SECTIONS.map((section) => ({
    section,
    controls: THEME_CONTROLS.filter(
      (control) => control.section === section && matches.has(control.id),
    ),
  })).filter((entry) => entry.controls.length > 0);

  if (visibleSections.length === 0) {
    return (
      <Stack gap="xs" align="flex-start">
        <Text c="dimmed" size="sm">
          {t("noSettingsMatch", { query: query.trim() })}
        </Text>
        <Button variant="light" size="xs" onClick={onClearSearch}>
          {t("clearSearch")}
        </Button>
      </Stack>
    );
  }

  return (
    <Stack gap="sm">
      {visibleSections.map(({ section, controls }) => {
        const label = t(`sections.${section}`);
        const open = searching || isExpanded(section);
        const differs = sectionDiffers(section, themeData, MANTINE_DEFAULTS);
        const Icon = THEME_SECTION_ICONS[section];
        const headingId = `${themeSectionDomId(section)}-heading`;
        const bodyId = `${themeSectionDomId(section)}-body`;

        return (
          <Paper
            key={section}
            id={themeSectionDomId(section)}
            component="section"
            withBorder
            radius="md"
            shadow="xs"
            style={{ scrollMarginTop: "1rem" }}
          >
            <Group wrap="nowrap" gap={4} pr={4}>
              <Button
                id={headingId}
                variant="subtle"
                color="gray"
                fullWidth
                justify="space-between"
                aria-expanded={open}
                aria-controls={bodyId}
                disabled={searching}
                onClick={() => toggleSection(section)}
                leftSection={<Icon size={16} />}
                rightSection={
                  <IconChevronDown
                    size={16}
                    aria-hidden
                    style={{
                      transition: "transform 150ms ease",
                      transform: open ? "rotate(180deg)" : undefined,
                    }}
                  />
                }
              >
                <Box component="span" style={{ flex: 1, textAlign: "left" }}>
                  {label}
                </Box>
              </Button>

              {readOnly ? null : (
                <Tooltip label={t("resetSection", { section: label })} openDelay={400}>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    size="md"
                    aria-label={t("resetSection", { section: label })}
                    disabled={!differs}
                    onClick={() => updateTheme(resetPatchForSection(section, MANTINE_DEFAULTS))}
                  >
                    <IconRotateClockwise size={16} />
                  </ActionIcon>
                </Tooltip>
              )}
            </Group>

            <Collapse expanded={open}>
              <Stack id={bodyId} component="section" gap="xs" p="xs" aria-labelledby={headingId}>
                {controls.map((control) => {
                  const Control = CONTROL_COMPONENTS[control.id];
                  return Control ? <Control key={control.id} /> : null;
                })}
              </Stack>
            </Collapse>
          </Paper>
        );
      })}
    </Stack>
  );
}
