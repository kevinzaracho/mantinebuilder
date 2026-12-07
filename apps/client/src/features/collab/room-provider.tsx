/**
 * RoomProvider: one WebSocket per open remote project, shared by its pages and themes.
 *
 * `CollabProjectLayout` is the layout route of `/project/:projectId`. Local (guest) projects
 * have no room and get no provider. Changes are sent through the room, and the REST flow stays
 * for local projects and for the explicit fallback (see use-page-room and use-theme-room).
 */

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Outlet, useParams, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { notifications } from "@mantine/notifications";
import PartySocket from "partysocket";
import { useCollabStore } from "./collab-store";
import { RoomSession, type RoomNotice } from "./room-session";
import { roomEndpointForProject } from "./room-config";
import { createPeerNoticeBatcher, type PeerNotice } from "./presence-view";

/** Join and leave notices wait this long, so several people arriving together are one notice */
const PEER_NOTICE_DELAY_MS = 1_500;

const RoomContext = createContext<RoomSession | null>(null);

/** The session of the open project room, or null (local projects, or before the room opens). */
export function useRoomSession(): RoomSession | null {
  return useContext(RoomContext);
}

export function RoomProvider({ projectId, children }: { projectId: string; children: ReactNode }) {
  const { t } = useTranslation("collab");
  const [session, setSession] = useState<RoomSession | null>(null);

  // The effect below must not restart the socket when the language changes
  const tRef = useRef(t);
  useLayoutEffect(() => {
    tRef.current = t;
  });

  useEffect(() => {
    const endpoint = roomEndpointForProject(projectId);
    const socket = new PartySocket({
      host: endpoint.host,
      protocol: endpoint.protocol,
      basePath: endpoint.basePath,
      // Frames sent while the socket is down are not queued: pending ops are resent after the
      // next snapshot, so a queue would only send them twice.
      maxEnqueuedMessages: 0,
    });

    const announce = (notices: PeerNotice[]) => {
      const store = useCollabStore.getState();
      if (!store.notifyPeers) return;
      const text = describePeerNotices(notices, tRef.current);
      store.announce(text);
      notifications.show({ message: text, autoClose: 4_000, color: "gray" });
    };
    const batcher = createPeerNoticeBatcher({ delayMs: PEER_NOTICE_DELAY_MS, onFlush: announce });

    const room = new RoomSession({
      onPeerJoin: (peer) => batcher.push({ kind: "joined", name: peer.name }),
      onPeerLeave: (peer) => batcher.push({ kind: "left", name: peer.name }),
      onNotice: (notice) => showNotice(notice, tRef.current),
    });
    room.attach(socket);
    socket.addEventListener("open", () => room.handleOpen());
    socket.addEventListener("close", () => room.handleClose());
    socket.addEventListener("message", (event) => room.handleMessage(event.data));
    setSession(room);

    return () => {
      batcher.dispose();
      // Close the session first, so the socket's own close event is not reported as offline
      room.close();
      socket.close();
      useCollabStore.getState().reset();
      setSession(null);
    };
  }, [projectId]);

  return <RoomContext.Provider value={session}>{children}</RoomContext.Provider>;
}

/** Layout route of `/project/:projectId`: a room for remote projects, nothing for local ones. */
export function CollabProjectLayout() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams] = useSearchParams();
  const isLocalProject = searchParams.get("local") === "true";

  if (!projectId || isLocalProject) return <Outlet />;
  return (
    <RoomProvider projectId={projectId}>
      <Outlet />
    </RoomProvider>
  );
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** One sentence for a batch of join and leave notices. */
export function describePeerNotices(notices: PeerNotice[], t: Translate): string {
  if (notices.length === 1) {
    const [only] = notices;
    if (only) {
      return t(only.kind === "joined" ? "peers.joined" : "peers.left", { name: only.name });
    }
  }
  return t("peers.many", { count: notices.length });
}

function showNotice(notice: RoomNotice, t: Translate): void {
  if (notice.kind === "rejected") {
    notifications.show({
      message: t(notice.reason === "read-only" ? "notices.readOnly" : "notices.rejected"),
      color: "red",
    });
    return;
  }
  notifications.show({ message: t("notices.serverError"), color: "red" });
}
