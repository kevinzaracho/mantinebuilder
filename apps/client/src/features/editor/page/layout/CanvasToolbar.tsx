/**
 * The canvas toolbar, at the bottom right of the viewport: zoom, the device frame (a preset or a
 * custom width) and the frame's size, labelled. It replaces the unlabelled numbers the old footer
 * showed.
 */

import {
  ActionIcon,
  Button,
  Divider,
  Group,
  Menu,
  NumberInput,
  Paper,
  Select,
  Text,
  Tooltip,
} from "@mantine/core";
import { IconMinus, IconPlus } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { ZOOM_STEPS, formatZoom } from "./zoom";
import { useCanvasViewStore } from "./canvas-view-store";
import { CUSTOM_WIDTH_BOUNDS, DEVICE_PRESETS, type DeviceId } from "../iframe/viewport-presets";
import { shortcutLabel } from "../editing/keyboard-map";

const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform);

export function CanvasToolbar() {
  const { t } = useTranslation("editor");
  const zoom = useCanvasViewStore((s) => s.zoom);
  const device = useCanvasViewStore((s) => s.device);
  const frameWidth = useCanvasViewStore((s) => s.frameWidth);
  const zoomStep = useCanvasViewStore((s) => s.zoomStep);
  const setZoom = useCanvasViewStore((s) => s.setZoom);
  const fit = useCanvasViewStore((s) => s.fit);
  const resetZoom = useCanvasViewStore((s) => s.resetZoom);
  const setDevice = useCanvasViewStore((s) => s.setDevice);

  const deviceData = [
    ...DEVICE_PRESETS.map((preset) => ({
      value: preset.id,
      label: `${t(`stage.device.${preset.id}`)} · ${preset.width}`,
    })),
    { value: "custom", label: t("stage.device.custom") },
  ];

  return (
    <Paper
      role="toolbar"
      aria-label={t("stage.toolbar")}
      shadow="md"
      radius="md"
      withBorder
      p={4}
      style={{ position: "absolute", right: 12, bottom: 12, zIndex: 8 }}
    >
      <Group gap={4} wrap="nowrap">
        <Tooltip
          label={`${t("stage.zoomOut")} (${shortcutLabel({ mod: true, key: "-" }, MAC)})`}
          withArrow
        >
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={t("stage.zoomOut")}
            onClick={() => zoomStep(-1)}
          >
            <IconMinus size={16} aria-hidden />
          </ActionIcon>
        </Tooltip>

        <Menu position="top" withinPortal>
          <Menu.Target>
            <Button
              variant="subtle"
              color="gray"
              size="compact-sm"
              miw={56}
              aria-label={t("stage.zoomLabel", { zoom: formatZoom(zoom) })}
            >
              {formatZoom(zoom)}
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            {ZOOM_STEPS.map((step) => (
              <Menu.Item key={step} onClick={() => setZoom(step)}>
                {formatZoom(step)}
              </Menu.Item>
            ))}
            <Menu.Divider />
            <Menu.Item
              rightSection={
                <Text size="xs" c="dimmed">
                  {shortcutLabel({ shift: true, key: "1" }, MAC)}
                </Text>
              }
              onClick={fit}
            >
              {t("stage.zoomFit")}
            </Menu.Item>
            <Menu.Item
              rightSection={
                <Text size="xs" c="dimmed">
                  {shortcutLabel({ mod: true, key: "0" }, MAC)}
                </Text>
              }
              onClick={resetZoom}
            >
              {t("stage.zoomReset")}
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>

        <Tooltip
          label={`${t("stage.zoomIn")} (${shortcutLabel({ mod: true, key: "+" }, MAC)})`}
          withArrow
        >
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={t("stage.zoomIn")}
            onClick={() => zoomStep(1)}
          >
            <IconPlus size={16} aria-hidden />
          </ActionIcon>
        </Tooltip>

        <Divider orientation="vertical" />

        <Select
          aria-label={t("stage.device.label")}
          size="xs"
          w={170}
          allowDeselect={false}
          data={deviceData}
          value={device}
          onChange={(value) => {
            if (value) setDevice(value as DeviceId);
          }}
          comboboxProps={{ withinPortal: true, position: "top-end" }}
        />

        {device === "custom" && (
          <NumberInput
            aria-label={t("stage.customWidth")}
            size="xs"
            w={100}
            min={CUSTOM_WIDTH_BOUNDS.min}
            max={CUSTOM_WIDTH_BOUNDS.max}
            suffix=" px"
            allowDecimal={false}
            value={frameWidth}
            onChange={(value) => {
              if (typeof value === "number") setDevice("custom", value);
            }}
          />
        )}

        <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }} data-testid="frame-size">
          {t("stage.frameWidth", { width: frameWidth })}
        </Text>
      </Group>
    </Paper>
  );
}
