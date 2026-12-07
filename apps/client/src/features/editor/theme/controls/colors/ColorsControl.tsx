import {
  ActionIcon,
  Anchor,
  Box,
  Button,
  ColorSwatch,
  DEFAULT_THEME,
  Group,
  Modal,
  ScrollAreaAutosize,
  Stack,
  Text,
  useComputedColorScheme,
} from "@mantine/core";
import { useTranslation } from "react-i18next";
import { notifications } from "@mantine/notifications";
import { useMemo, useState } from "react";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";
import { DropdownInputColor } from "../../components/DropdownInputColor";

type ColorTuple = [string, string, string, string, string, string, string, string, string, string];

export function ColorsControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking, openJsonModal } = useThemeEditorContext();
  const [modalOpened, setModalOpened] = useState(false);
  const [editingColor, setEditingColor] = useState<{
    colorName: string;
    colorIndex: number;
  } | null>(null);

  const scheme = useComputedColorScheme();

  const primaryShade = useMemo(() => {
    if (!themeData?.primaryShade) return 5;
    return typeof themeData.primaryShade === "object"
      ? themeData.primaryShade[scheme]
      : themeData.primaryShade;
  }, [themeData, scheme]);

  const colors = (themeData?.colors ?? DEFAULT_THEME.colors) as Record<string, string[]>;

  const colorsToRender = useMemo(() => {
    const entries = Object.entries(colors);
    return Object.fromEntries(
      entries.map(([colorName, values]) => [
        colorName,
        (values as string[])[primaryShade] ?? (values as string[])[0],
      ]),
    );
  }, [colors, primaryShade]);

  const handleColorChange = async (colorName: string, colorIndex: number, newColor: string) => {
    try {
      const currentColors = { ...colors } as Record<string, string[]>;
      if (!currentColors[colorName]) return;

      const newColorArray = [...currentColors[colorName]];
      newColorArray[colorIndex] = newColor;
      currentColors[colorName] = newColorArray as ColorTuple;

      updateTheme({ colors: currentColors });
      setEditingColor(null);
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateColor"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  return (
    <>
      <Group justify="space-between">
        <InputLabelInfoGroup
          label={t("colors")}
          info={
            <Text size="sm">
              The color palette used throughout the theme. Each color has 10 shades (0-9).
            </Text>
          }
        />

        <Button p={0} variant="transparent" size="xs" onClick={() => setModalOpened(true)}>
          <Box display="grid" style={{ gridAutoFlow: "column" }}>
            {Object.entries(colorsToRender)
              .slice(0, 8)
              .map(([colorName, color], index) => (
                <ColorSwatch
                  style={{ zIndex: index }}
                  ml={index !== 0 ? "-1rem" : 0}
                  size="1.5rem"
                  key={"color-list-" + colorName}
                  color={color}
                />
              ))}
          </Box>
        </Button>
      </Group>

      <Modal
        centered
        opened={modalOpened}
        onClose={() => {
          setModalOpened(false);
          setEditingColor(null);
        }}
        title={t("editColors")}
        size="auto"
        scrollAreaComponent={ScrollAreaAutosize}
      >
        <Box
          display="grid"
          style={{
            gridTemplateColumns: "auto auto auto",
            gap: "var(--mantine-spacing-xl)",
          }}
        >
          {/* Left side: Color palettes in 2 columns */}
          <Box style={{ gridColumn: "span 2" }}>
            <Text size="sm" c="dimmed" mb="md">
              {t("themeEditor:controls.colorsHint")}{" "}
              <Anchor
                component="button"
                type="button"
                onClick={() => {
                  setModalOpened(false);
                  setEditingColor(null);
                  openJsonModal();
                }}
              >
                {t("editAsJson")}
              </Anchor>
              .
            </Text>

            <Box
              display="grid"
              style={{
                gridTemplateColumns: "auto auto",
                gap: "var(--mantine-spacing-md)",
              }}
            >
              {Object.entries(colors).map(([colorName, values]) => (
                <Box key={colorName}>
                  <Text fw={500} mb="xs" tt="capitalize">
                    {colorName}
                  </Text>
                  <Box
                    display="grid"
                    style={{
                      gridTemplateColumns: "repeat(10, auto)",
                      gap: "0.5rem",
                    }}
                  >
                    {(values as string[]).map((color: string, index: number) => {
                      const isSelected =
                        editingColor?.colorName === colorName && editingColor?.colorIndex === index;

                      return (
                        <ActionIcon
                          key={`${colorName}-${index}`}
                          variant="transparent"
                          size="lg"
                          onClick={() =>
                            setEditingColor({
                              colorName,
                              colorIndex: index,
                            })
                          }
                          disabled={isWorking}
                          style={{
                            outline: isSelected ? `2px solid ${color}` : undefined,
                            outlineOffset: isSelected ? "2px" : undefined,
                            borderRadius: "var(--mantine-radius-sm)",
                          }}
                        >
                          <ColorSwatch size="1.25rem" color={color} />
                        </ActionIcon>
                      );
                    })}
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>

          {/* Right side: Color editor */}
          <Box
            style={{
              width: 280,
              position: "sticky",
              top: 0,
              alignSelf: "start",
            }}
          >
            {editingColor ? (
              <Stack gap="sm">
                <Text fw={500}>
                  Editing: {editingColor.colorName} [{editingColor.colorIndex}]
                </Text>
                <DropdownInputColor
                  key={`${editingColor.colorName}-${editingColor.colorIndex}`}
                  color={
                    (colors[editingColor.colorName] as string[])?.[editingColor.colorIndex] ??
                    "#000"
                  }
                  onChange={(newColor: string) =>
                    handleColorChange(editingColor.colorName, editingColor.colorIndex, newColor)
                  }
                />
              </Stack>
            ) : (
              <Text size="sm" c="dimmed" ta="center">
                {t("themeEditor:controls.selectColorToEdit")}
              </Text>
            )}
          </Box>
        </Box>
      </Modal>
    </>
  );
}
