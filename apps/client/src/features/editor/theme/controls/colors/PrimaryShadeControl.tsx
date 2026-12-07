import {
  ActionIcon,
  Box,
  Button,
  ColorSwatch,
  DEFAULT_THEME,
  Divider,
  Group,
  Popover,
  SegmentedControl,
  Stack,
  Text,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconMoon, IconSunHigh } from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

type MantineColorShade = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

const shades: MantineColorShade[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

interface LocalShadeState {
  light: MantineColorShade;
  dark: MantineColorShade;
  isLinked: boolean;
}

export function PrimaryShadeControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking, previewTheme, clearPreview } = useThemeEditorContext();

  const colors = (themeData?.colors ?? DEFAULT_THEME.colors) as Record<string, string[]>;
  const primaryColor = themeData?.primaryColor ?? DEFAULT_THEME.primaryColor;

  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localState, setLocalState] = useState<LocalShadeState>({
    light: 6,
    dark: 8,
    isLinked: true,
  });

  // Trigger preview when local state changes while popover is open
  useEffect(() => {
    if (!popoverOpened) return;
    if (localState.isLinked) {
      previewTheme({ primaryShade: localState.light });
    } else {
      previewTheme({ primaryShade: { light: localState.light, dark: localState.dark } });
    }
  }, [popoverOpened, localState, previewTheme]);

  const isLinked = useMemo(() => {
    return typeof themeData?.primaryShade === "number";
  }, [themeData]);

  const lightShade = useMemo((): MantineColorShade => {
    if (!themeData?.primaryShade) return 6;
    return typeof themeData.primaryShade === "object"
      ? (themeData.primaryShade.light as MantineColorShade)
      : (themeData.primaryShade as MantineColorShade);
  }, [themeData]);

  const darkShade = useMemo((): MantineColorShade => {
    if (!themeData?.primaryShade) return 8;
    return typeof themeData.primaryShade === "object"
      ? (themeData.primaryShade.dark as MantineColorShade)
      : (themeData.primaryShade as MantineColorShade);
  }, [themeData]);

  const handleOpen = () => {
    setLocalState({
      light: lightShade,
      dark: darkShade,
      isLinked: isLinked,
    });
    setPopoverOpened(true);
  };

  const handleApply = async () => {
    try {
      if (localState.isLinked) {
        updateTheme({ primaryShade: localState.light });
      } else {
        updateTheme({
          primaryShade: {
            light: localState.light,
            dark: localState.dark,
          },
        });
      }
      clearPreview();
      setPopoverOpened(false);
    } catch (error) {
      notifications.show({
        title: t("failedToUpdatePrimaryShade"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const hasChanges =
    localState.light !== lightShade ||
    localState.dark !== darkShade ||
    localState.isLinked !== isLinked;

  // Display label for the button
  const displayLabel = isLinked ? `${lightShade}` : `${lightShade} / ${darkShade}`;

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("primaryShade")}
        info={<Text size="sm">{t("primaryShadeInfoFull")}</Text>}
      />

      <Popover
        withArrow
        width={280}
        opened={popoverOpened}
        onChange={(opened) => {
          if (!opened) {
            clearPreview();
            setPopoverOpened(false);
          }
        }}
      >
        <Popover.Target>
          <Button
            variant="default"
            size="xs"
            style={{ cursor: isWorking ? "wait" : "pointer" }}
            onClick={handleOpen}
          >
            <Group gap="xs">
              <ColorSwatch size="1rem" color={colors[primaryColor]?.[lightShade] ?? "#228be6"} />
              <Text size="xs">{displayLabel}</Text>
              {!isLinked && (
                <ColorSwatch size="1rem" color={colors[primaryColor]?.[darkShade] ?? "#228be6"} />
              )}
            </Group>
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="md">
            {/* Linked/Separate toggle */}
            <SegmentedControl
              size="xs"
              fullWidth
              value={localState.isLinked ? "linked" : "separate"}
              onChange={(v) => {
                setLocalState((prev) => {
                  if (v === "linked") {
                    return { light: prev.light, dark: prev.light, isLinked: true };
                  } else {
                    return { ...prev, isLinked: false };
                  }
                });
              }}
              data={[
                { value: "linked", label: t("unified") },
                { value: "separate", label: t("lightDark") },
              ]}
              disabled={isWorking}
            />

            <Divider />

            {/* Light shade picker */}
            <Stack gap="xs">
              <Group gap="xs">
                <IconSunHigh size="1rem" />
                <Text size="sm" fw={500}>
                  {localState.isLinked ? t("shade") : t("lightMode")}
                </Text>
              </Group>
              <Box display="grid" style={{ gridTemplateColumns: "repeat(5, 1fr)", gap: "0.5rem" }}>
                {shades.map((shade) => {
                  const shadeColor = colors[primaryColor]?.[shade] ?? "#228be6";
                  const isSelected = localState.light === shade;

                  return (
                    <ActionIcon
                      key={shade}
                      variant="transparent"
                      size="lg"
                      onClick={() => {
                        setLocalState((prev) => {
                          if (prev.isLinked) {
                            return { ...prev, light: shade, dark: shade };
                          }
                          return { ...prev, light: shade };
                        });
                      }}
                      disabled={isWorking}
                      style={{
                        outline: isSelected ? `2px solid ${shadeColor}` : undefined,
                        outlineOffset: isSelected ? "2px" : undefined,
                        borderRadius: "var(--mantine-radius-sm)",
                      }}
                    >
                      <ColorSwatch size="1.25rem" color={shadeColor} />
                    </ActionIcon>
                  );
                })}
              </Box>
            </Stack>

            {/* Dark shade picker (only when unlinked) */}
            {!localState.isLinked && (
              <>
                <Divider />
                <Stack gap="xs">
                  <Group gap="xs">
                    <IconMoon size="1rem" />
                    <Text size="sm" fw={500}>
                      {t("darkMode")}
                    </Text>
                  </Group>
                  <Box
                    display="grid"
                    style={{ gridTemplateColumns: "repeat(5, 1fr)", gap: "0.5rem" }}
                  >
                    {shades.map((shade) => {
                      const shadeColor = colors[primaryColor]?.[shade] ?? "#228be6";
                      const isSelected = localState.dark === shade;

                      return (
                        <ActionIcon
                          key={shade}
                          variant="transparent"
                          size="lg"
                          onClick={() => {
                            setLocalState((prev) => ({ ...prev, dark: shade }));
                          }}
                          disabled={isWorking}
                          style={{
                            outline: isSelected ? `2px solid ${shadeColor}` : undefined,
                            outlineOffset: isSelected ? "2px" : undefined,
                            borderRadius: "var(--mantine-radius-sm)",
                          }}
                        >
                          <ColorSwatch size="1.25rem" color={shadeColor} />
                        </ActionIcon>
                      );
                    })}
                  </Box>
                </Stack>
              </>
            )}

            <Button size="xs" onClick={handleApply} disabled={isWorking || !hasChanges}>
              {t("apply")}
            </Button>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
