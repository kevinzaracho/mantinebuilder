/**
 * Collab store: what the editor shows about the room (connection, people, their presence, and
 * this editor's own cursor and activity, which are sent to the room).
 *
 * The document state lives in the page and theme stores. The RoomSession and the document
 * bindings write this store; the header, avatars, cursors and selections read it.
 */

import { create } from "zustand";
import type { Peer, PresenceState } from "@mantinebuilder/collab";

export type RoomStatus = "connecting" | "online" | "offline";

const NOTIFY_KEY = "mantinebuilder_collab_notifications";

/** Join and leave notices are on unless the user turned them off. */
export function readNotifyPreference(): boolean {
  try {
    return globalThis.localStorage?.getItem(NOTIFY_KEY) !== "false";
  } catch {
    return true;
  }
}

function writeNotifyPreference(value: boolean): void {
  try {
    globalThis.localStorage?.setItem(NOTIFY_KEY, String(value));
  } catch {
    // Storage unavailable (private mode): the preference lasts for this page only
  }
}

export interface PeerEntry {
  peer: Peer;
  /** Last presence the room relayed for this person (null until they send one) */
  state: PresenceState | null;
  /** Epoch ms of the last presence update, used to hide idle cursors */
  updatedAt: number | null;
}

export interface CollabState {
  status: RoomStatus;
  /** True once the room has been unreachable for OFFLINE_FALLBACK_MS */
  offlineLong: boolean;
  /** Local operations not yet acknowledged by the room */
  pendingOps: number;
  /** The socket's own identity in the room, null until the first welcome */
  self: Peer | null;
  /** Everyone else in the room, keyed by clientId */
  peers: Record<string, PeerEntry>;
  /** clientId of the person this editor follows, or null */
  followingId: string | null;
  /** Text for the polite live region (joins and leaves) */
  announcement: string;
  /** Join and leave notices (toasts and announcements) */
  notifyPeers: boolean;
  /** This editor's pointer on the canvas: x 0..1 of the width, y px from the page top */
  localCursor: { x: number; y: number } | null;
  /** Epoch ms of the last local edit that was sent (activity "editing" for a few seconds) */
  lastEditAt: number | null;
  /** True while Claude is editing for this person (presence activity "generating") */
  generating: boolean;
}

export interface CollabActions {
  setStatus: (status: RoomStatus) => void;
  setOfflineLong: (offlineLong: boolean) => void;
  setPendingOps: (count: number) => void;
  setSelf: (self: Peer | null) => void;
  /** Replaces the whole roster (welcome). The own clientId is removed from the peers. */
  setRoster: (self: Peer, peers: (Peer & { state: PresenceState | null })[], now: number) => void;
  upsertPeer: (peer: Peer) => void;
  removePeer: (clientId: string) => void;
  setPresence: (clientId: string, state: PresenceState, now: number) => void;
  setFollowing: (clientId: string | null) => void;
  announce: (text: string) => void;
  setNotifyPeers: (value: boolean) => void;
  setLocalCursor: (cursor: { x: number; y: number } | null) => void;
  markEditing: (now: number) => void;
  /** Claude started or finished a run for this person */
  setGenerating: (generating: boolean) => void;
  /** Forgets the room (the editor left the project, or the room was closed for good) */
  reset: () => void;
}

const INITIAL: CollabState = {
  status: "connecting",
  offlineLong: false,
  pendingOps: 0,
  self: null,
  peers: {},
  followingId: null,
  announcement: "",
  notifyPeers: readNotifyPreference(),
  localCursor: null,
  lastEditAt: null,
  generating: false,
};

export const useCollabStore = create<CollabState & CollabActions>()((set) => ({
  ...INITIAL,

  setStatus: (status) => set({ status }),
  setOfflineLong: (offlineLong) => set({ offlineLong }),
  setPendingOps: (pendingOps) => set({ pendingOps }),
  setSelf: (self) => set({ self }),

  setRoster: (self, peers, now) =>
    set({
      self,
      peers: Object.fromEntries(
        peers
          .filter((peer) => peer.clientId !== self.clientId)
          .map((peer) => [
            peer.clientId,
            { peer: stripState(peer), state: peer.state, updatedAt: peer.state ? now : null },
          ]),
      ),
    }),

  upsertPeer: (peer) =>
    set((state) => {
      if (state.self?.clientId === peer.clientId) return { self: peer };
      const existing = state.peers[peer.clientId];
      return {
        peers: {
          ...state.peers,
          [peer.clientId]: {
            peer,
            state: existing?.state ?? null,
            updatedAt: existing?.updatedAt ?? null,
          },
        },
      };
    }),

  removePeer: (clientId) =>
    set((state) => {
      const { [clientId]: _gone, ...peers } = state.peers;
      return {
        peers,
        followingId: state.followingId === clientId ? null : state.followingId,
      };
    }),

  setPresence: (clientId, presence, now) =>
    set((state) => {
      const existing = state.peers[clientId];
      if (!existing) return {};
      return {
        peers: {
          ...state.peers,
          [clientId]: { ...existing, state: presence, updatedAt: now },
        },
      };
    }),

  setFollowing: (followingId) => set({ followingId }),
  announce: (announcement) => set({ announcement }),

  setNotifyPeers: (notifyPeers) => {
    writeNotifyPreference(notifyPeers);
    set({ notifyPeers });
  },

  setLocalCursor: (localCursor) => set({ localCursor }),
  markEditing: (now) => set({ lastEditAt: now }),
  setGenerating: (generating) => set({ generating }),

  reset: () => set({ ...INITIAL, notifyPeers: readNotifyPreference() }),
}));

/** The peer as stored: the presence lives in the peer entry, not in the peer object. */
function stripState(peer: Peer & { state: PresenceState | null }): Peer {
  const { state: _state, ...rest } = peer;
  return rest;
}
