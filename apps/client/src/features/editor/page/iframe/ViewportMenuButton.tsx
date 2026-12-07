/**
 * Viewport Menu Button
 *
 * ActionIcon with IconDevices that opens a dropdown menu to switch
 * between Desktop / Tablet / Mobile viewport widths for the iframe canvas.
 * Placed in the sidebar footer between Outline toggle and Color Scheme.
 */

import { ActionIcon, Menu, Tooltip } from "@mantine/core";
import {
  IconDeviceDesktop,
  IconDeviceIpadHorizontal,
  IconDeviceMobile,
  IconDevices,
  IconCheck,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { VIEWPORT_PRESETS } from "./viewport-presets";

const ICONS = [IconDeviceDesktop, IconDeviceIpadHorizontal, IconDeviceMobile];

export function ViewportMenuButton() {
  const { t } = useTranslation("common");
  const viewportIndex = usePageEditorStore((s) => s.viewportIndex);
  const setViewportIndex = usePageEditorStore((s) => s.setViewportIndex);

  return (
    <Menu position="top" withinPortal>
      <Menu.Target>
        <Tooltip label={t("viewport", "Viewport")}>
          <ActionIcon variant="subtle" color="default" aria-label={t("viewport", "Viewport")}>
            <IconDevices size="1.25rem" />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>

      <Menu.Dropdown>
        {VIEWPORT_PRESETS.map((preset, idx) => {
          const Icon = ICONS[idx];
          const isActive = idx === viewportIndex;
          return (
            <Menu.Item
              key={preset.label}
              leftSection={<Icon size={14} />}
              rightSection={isActive ? <IconCheck size={14} /> : null}
              onClick={() => setViewportIndex(idx)}
            >
              {preset.label}
              {preset.width ? ` (${preset.width}px)` : ""}
            </Menu.Item>
          );
        })}
      </Menu.Dropdown>
    </Menu>
  );
}
