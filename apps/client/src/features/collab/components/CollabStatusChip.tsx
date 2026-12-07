/**
 * Connection status of the project room: "Live", "Connecting…", or "Offline — changes will sync",
 * with the number of local changes the room has not confirmed yet. The menu turns join and leave
 * notices on and off. The live region announces joins and leaves to screen readers.
 */

import {
  Button,
  Group,
  Menu,
  MenuDropdown,
  MenuItem,
  MenuTarget,
  VisuallyHidden,
} from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useCollabStore, type RoomStatus } from "../collab-store";

type Tone = "green" | "yellow" | "red";

export function statusLabel(
  status: RoomStatus,
  offlineLong: boolean,
  t: (key: string) => string,
): { text: string; tone: Tone } {
  if (status === "online") return { text: t("status.live"), tone: "green" };
  if (status === "connecting") return { text: t("status.connecting"), tone: "yellow" };
  return {
    text: offlineLong ? t("status.offlineLong") : t("status.offline"),
    tone: "red",
  };
}

/**
 * The short label the chip shows: the full wording (with the pending count) is in the tooltip and
 * the accessible name, so the header does not crowd the page title.
 */
export function shortStatusLabel(status: RoomStatus, t: (key: string) => string): string {
  if (status === "online") return t("status.live");
  if (status === "connecting") return t("status.connecting");
  return t("status.offlineShort");
}

export function CollabStatusChip() {
  const { t } = useTranslation("collab");
  const status = useCollabStore((s) => s.status);
  const offlineLong = useCollabStore((s) => s.offlineLong);
  const pendingOps = useCollabStore((s) => s.pendingOps);
  const notifyPeers = useCollabStore((s) => s.notifyPeers);
  const setNotifyPeers = useCollabStore((s) => s.setNotifyPeers);
  const announcement = useCollabStore((s) => s.announcement);

  const { text, tone } = statusLabel(status, offlineLong, t);
  const pending = pendingOps > 0 ? ` · ${t("status.pending", { count: pendingOps })}` : "";
  const short = shortStatusLabel(status, t);

  return (
    <Group gap={0} wrap="nowrap">
      <Menu position="bottom-end" withinPortal>
        <MenuTarget>
          <Button
            variant="subtle"
            size="compact-sm"
            color={tone}
            title={`${text}${pending}`}
            aria-label={`${text}${pending}`}
            leftSection={
              <span
                aria-hidden
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: `var(--mantine-color-${tone}-6)`,
                  display: "inline-block",
                }}
              />
            }
          >
            {short}
          </Button>
        </MenuTarget>
        <MenuDropdown>
          <MenuItem
            onClick={() => setNotifyPeers(!notifyPeers)}
            aria-checked={notifyPeers}
            role="menuitemcheckbox"
            rightSection={notifyPeers ? <IconCheck size={14} aria-hidden /> : null}
          >
            {t("settings.notifyPeers")}
          </MenuItem>
        </MenuDropdown>
      </Menu>
      <VisuallyHidden component="output" aria-live="polite">
        {announcement}
      </VisuallyHidden>
    </Group>
  );
}
