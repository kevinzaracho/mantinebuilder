/**
 * Sends this editor's presence (where it is, its selection, its cursor and whether it is editing)
 * to the room, throttled. Re-sent after a reconnect, because the room forgets presence with the
 * socket.
 */

import { useEffect, useMemo } from "react";
import { throttle, type PresenceState } from "@mantinebuilder/collab";
import { useCollabStore } from "./collab-store";
import { PRESENCE_THROTTLE_MS } from "./room-config";
import { presenceActivity, type PresenceLocation } from "./presence-view";
import { useRoomSession } from "./room-provider";

/** An edit counts as activity for this long */
const EDITING_WINDOW_MS = 2_000;

export function usePresenceReporter(location: PresenceLocation | null, selection: string[]): void {
  const session = useRoomSession();
  const connected = useCollabStore((s) => s.status === "online");
  const cursor = useCollabStore((s) => s.localCursor);
  const lastEditAt = useCollabStore((s) => s.lastEditAt);
  const generating = useCollabStore((s) => s.generating);

  const selectionKey = selection.join("\u0000");
  // A string, so the effect below runs only when something the room should know has changed
  const stateJson = location
    ? JSON.stringify(buildState(location, cursor, selectionKey, lastEditAt, generating))
    : null;

  const send = useMemo(
    () =>
      session
        ? throttle((next: PresenceState) => session.sendPresence(next), PRESENCE_THROTTLE_MS)
        : null,
    [session],
  );

  useEffect(() => {
    if (!send || !connected || stateJson === null) return;
    send(JSON.parse(stateJson) as PresenceState);
  }, [send, connected, stateJson]);

  useEffect(() => () => send?.cancel(), [send]);
}

function buildState(
  location: PresenceLocation,
  cursor: { x: number; y: number } | null,
  selectionKey: string,
  lastEditAt: number | null,
  generating: boolean,
): PresenceState {
  const editing = lastEditAt !== null && Date.now() - lastEditAt < EDITING_WINDOW_MS;
  return {
    location,
    cursor,
    selection: selectionKey === "" ? [] : selectionKey.split("\u0000"),
    activity: presenceActivity({ editing, generating }),
  };
}
