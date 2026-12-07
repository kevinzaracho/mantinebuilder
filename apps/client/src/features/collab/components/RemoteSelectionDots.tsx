/**
 * Dots in the layer tree for the people who selected this node. Subscribes to the collab store
 * for this node only, so the rest of the tree does not re-render when someone moves.
 */

import { useShallow } from "zustand/react/shallow";
import { useCollabStore } from "../collab-store";
import { peersSelecting } from "../presence-view";
import { PeerDots } from "./PeerDots";

export function RemoteSelectionDots({ nodeId }: { nodeId: string }) {
  const entries = useCollabStore(useShallow((s) => peersSelecting(s.peers, nodeId)));
  if (entries.length === 0) return null;
  return <PeerDots entries={entries} />;
}
