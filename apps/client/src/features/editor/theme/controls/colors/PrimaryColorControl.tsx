import {
  ActionIcon,
  Box,
  Button,
  ColorSwatch,
  DEFAULT_THEME,
  Group,
  MantineColorShade,
  Popover,
  Stack,
  Text,
  useComputedColorScheme,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { memo, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

export function PrimaryColorControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking, previewTheme, clearPreview } = useThemeEditorContext();
  const scheme = useComputedColorScheme();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localColor, setLocalColor] = useState<string | null>(null);

  const primaryShade = useMemo(() => {
    if (!themeData) return 5;

    return typeof themeData.primaryShade === "object"
      ? themeData.primaryShade[scheme]
      : ((themeData.primaryShade as MantineColorShade) ?? 5);
  }, [scheme, themeData]);

  const colors = useMemo(() => {
    return (themeData?.colors ?? DEFAULT_THEME.colors) as Record<string, string[]>;
  }, [themeData]);

  const primaryColor = themeData?.primaryColor ?? DEFAULT_THEME.primaryColor;

  const handleApply = async () => {
    if (!localColor) return;
    try {
      updateTheme({ primaryColor: localColor });
      clearPreview();
      setPopoverOpened(false);
    } catch (error) {
      notifications.show({
        title: t("failedToUpdatePrimaryColor"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalColor(primaryColor);
    } else {
      // Closed without applying - clear preview
      clearPreview();
      setLocalColor(null);
    }
  };

  const handleColorSelect = (colorKey: string) => {
    setLocalColor(colorKey);
    previewTheme({ primaryColor: colorKey });
  };

  // Memoize color keys to avoid recalculating on each render
  const colorKeys = useMemo(() => Object.keys(colors), [colors]);

  const selectedColor = localColor ?? primaryColor;

  if (typeof primaryShade !== "number") {
    return null;
  }

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("primaryColor")}
        info={<Text size="sm">{t("primaryColorInfo")}</Text>}
      />

      <Popover withArrow opened={popoverOpened} onChange={handleOpenChange}>
        <Popover.Target>
          <ActionIcon
            variant="transparent"
            size="lg"
            disabled={isWorking}
            aria-label={t("selectPrimaryColor")}
            onClick={() => setPopoverOpened((o) => !o)}
          >
            <ColorSwatch color={colors[primaryColor]?.[primaryShade] ?? "#228be6"} size="1.5rem" />
          </ActionIcon>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack>
            <Box
              display="grid"
              style={{
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: "0.5rem",
              }}
            >
              {colorKeys.map((colorKey) => (
                <ColorOption
                  key={colorKey}
                  colorKey={colorKey}
                  colorValue={colors[colorKey]?.[primaryShade]}
                  isSelected={colorKey === selectedColor}
                  isWorking={isWorking}
                  onSelect={handleColorSelect}
                />
              ))}
            </Box>
            <Button
              size="xs"
              onClick={handleApply}
              disabled={isWorking || !localColor || localColor === primaryColor}
            >
              {t("apply")}
            </Button>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}

// Memoized color option to prevent unnecessary re-renders
const ColorOption = memo(function ColorOption({
  colorKey,
  colorValue,
  isSelected,
  isWorking,
  onSelect,
}: {
  colorKey: string;
  colorValue: string | undefined;
  isSelected: boolean;
  isWorking: boolean;
  onSelect: (colorKey: string) => void;
}) {
  if (!colorValue) return null;

  return (
    <ActionIcon
      variant="transparent"
      size="lg"
      onClick={() => onSelect(colorKey)}
      disabled={isWorking}
      style={{
        outline: isSelected ? `2px solid ${colorValue}` : undefined,
        outlineOffset: isSelected ? "2px" : undefined,
        borderRadius: "var(--mantine-radius-sm)",
      }}
    >
      <ColorSwatch size="1.25rem" color={colorValue} />
    </ActionIcon>
  );
});
