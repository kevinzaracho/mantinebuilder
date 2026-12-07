import {
  ActionIcon,
  AngleSlider,
  Box,
  Button,
  ColorSwatch,
  DEFAULT_THEME,
  Group,
  Popover,
  Stack,
  Text,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconCircleArrowUp } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

interface LocalGradient {
  from: string;
  to: string;
  deg: number;
}

export function DefaultGradientControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  const gradient = themeData?.defaultGradient ?? DEFAULT_THEME.defaultGradient;

  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localGradient, setLocalGradient] = useState<LocalGradient | null>(null);

  const gradientStyle = useMemo(() => {
    const deg = gradient?.deg ?? 45;
    const from = gradient?.from ?? "blue";
    const to = gradient?.to ?? "cyan";
    return `linear-gradient(${deg}deg, var(--mantine-color-${from}-filled), var(--mantine-color-${to}-filled))`;
  }, [gradient]);

  const handleApply = async () => {
    if (!localGradient) return;
    try {
      updateTheme({
        defaultGradient: localGradient,
      });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateGradient"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalGradient({
        from: gradient?.from ?? "blue",
        to: gradient?.to ?? "cyan",
        deg: gradient?.deg ?? 45,
      });
    } else {
      setLocalGradient(null);
    }
  };

  const currentGradient = localGradient ?? {
    from: gradient?.from ?? "blue",
    to: gradient?.to ?? "cyan",
    deg: gradient?.deg ?? 45,
  };

  const hasChanges =
    localGradient &&
    (localGradient.from !== (gradient?.from ?? "blue") ||
      localGradient.to !== (gradient?.to ?? "cyan") ||
      localGradient.deg !== (gradient?.deg ?? 45));

  const updateLocalGradient = (updates: Partial<LocalGradient>) => {
    setLocalGradient((prev) => ({
      from: prev?.from ?? gradient?.from ?? "blue",
      to: prev?.to ?? gradient?.to ?? "cyan",
      deg: prev?.deg ?? gradient?.deg ?? 45,
      ...updates,
    }));
  };

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("defaultGradient")}
        info={<Text size="sm">{t("defaultGradientInfoFull")}</Text>}
      />

      <Popover withArrow width={300} opened={popoverOpened} onChange={handleOpenChange}>
        <Popover.Target>
          <Button
            variant="default"
            size="xs"
            style={{ cursor: isWorking ? "wait" : "pointer" }}
            onClick={() => setPopoverOpened((o) => !o)}
            leftSection={
              <IconCircleArrowUp
                size="1.25rem"
                style={{
                  rotate: `${gradient?.deg ?? 45}deg`,
                }}
              />
            }
          >
            <Box
              style={{
                width: "2.5rem",
                height: "1rem",
                borderRadius: "0.25rem",
                background: gradientStyle,
              }}
            />
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="md">
            <Text size="sm" fw={500}>
              {t("from")}
            </Text>
            <Box display="grid" style={{ gridTemplateColumns: "repeat(5, 1fr)", gap: "0.5rem" }}>
              {Object.keys(themeData?.colors ?? DEFAULT_THEME.colors).map((colorKey) => {
                const isSelected = currentGradient.from === colorKey;
                return (
                  <ActionIcon
                    key={colorKey}
                    variant="transparent"
                    size="lg"
                    onClick={() => updateLocalGradient({ from: colorKey })}
                    disabled={isWorking}
                    style={{
                      outline: isSelected
                        ? `2px solid var(--mantine-color-${colorKey}-filled)`
                        : undefined,
                      outlineOffset: isSelected ? "2px" : undefined,
                      borderRadius: "var(--mantine-radius-sm)",
                    }}
                  >
                    <ColorSwatch size="1.25rem" color={`var(--mantine-color-${colorKey}-filled)`} />
                  </ActionIcon>
                );
              })}
            </Box>

            <Text size="sm" fw={500}>
              {t("to")}
            </Text>
            <Box display="grid" style={{ gridTemplateColumns: "repeat(5, 1fr)", gap: "0.5rem" }}>
              {Object.keys(themeData?.colors ?? DEFAULT_THEME.colors).map((colorKey) => {
                const isSelected = currentGradient.to === colorKey;
                return (
                  <ActionIcon
                    key={colorKey}
                    variant="transparent"
                    size="lg"
                    onClick={() => updateLocalGradient({ to: colorKey })}
                    disabled={isWorking}
                    style={{
                      outline: isSelected
                        ? `2px solid var(--mantine-color-${colorKey}-filled)`
                        : undefined,
                      outlineOffset: isSelected ? "2px" : undefined,
                      borderRadius: "var(--mantine-radius-sm)",
                    }}
                  >
                    <ColorSwatch size="1.25rem" color={`var(--mantine-color-${colorKey}-filled)`} />
                  </ActionIcon>
                );
              })}
            </Box>

            <Group justify="space-between" align="center">
              <Text size="sm" fw={500}>
                {t("angle")}
              </Text>
              <AngleSlider
                aria-label={t("gradientAngle")}
                size={50}
                thumbSize={6}
                value={currentGradient.deg}
                onChange={(value) => updateLocalGradient({ deg: value })}
                disabled={isWorking}
              />
            </Group>

            <Button size="xs" onClick={handleApply} disabled={isWorking || !hasChanges}>
              {t("apply")}
            </Button>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
