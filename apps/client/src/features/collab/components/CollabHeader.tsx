/**
 * The collaboration part of an editor header: who is here, and the connection status. It also
 * reports this editor's presence (location and selection) while the room is open. Renders nothing
 * for local projects, which have no room.
 */

import { Group } from "@mantine/core";
import { usePresenceReporter } from "../use-presence";
import type { PresenceLocation } from "../presence-view";
import { useRoomSession } from "../room-provider";
import { AvatarStack } from "./AvatarStack";
import { CollabStatusChip } from "./CollabStatusChip";

export function CollabHeader({
  location,
  selection = [],
}: {
  location: PresenceLocation;
  selection?: string[];
}) {
  const session = useRoomSession();
  usePresenceReporter(session ? location : null, selection);
  if (!session) return null;

  return (
    <Group gap="sm" wrap="nowrap">
      <AvatarStack />
      <CollabStatusChip />
    </Group>
  );
}
