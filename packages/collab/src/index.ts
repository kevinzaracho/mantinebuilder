/**
 * @mantinebuilder/collab: realtime collaboration core. Pure TypeScript (no DOM or React at runtime).
 * See README.md for the model.
 */

export type {
  AnyOp,
  DocKey,
  OpEnvelope,
  PageDoc,
  PageNode,
  PageOp,
  PageSettings,
  ThemeDoc,
  ThemeOp,
} from "./types";

export { canonicalNode, normalizePageDoc, jsonEqual, isNodeValue } from "./canonical";

export {
  applyPageOp,
  applyPageOps,
  collectIds,
  findNode,
  findParent,
  walkPageNodes,
  locateNode,
  type NodeLocation,
  type ParentRef,
} from "./page-ops";
export {
  diffPageDoc,
  diffPageDocDetailed,
  type PageDiffOptions,
  type PageDiffResult,
} from "./page-diff";

export { applyThemeOp, applyThemeOps, diffThemeDoc } from "./theme-ops";

export { applyOp, docKind, isPageOp, isThemeOp } from "./ops";

export type { ClientMessage, Peer, PresenceState, ServerMessage } from "./protocol";
export {
  parseClientMessage,
  parseServerMessage,
  PageOpSchema,
  ThemeOpSchema,
  PageEnvelopeSchema,
  ThemeEnvelopeSchema,
  PageDocSchema,
  ThemeDocSchema,
  PeerSchema,
  PresenceStateSchema,
  DocKeySchema,
  type ParseResult,
} from "./schemas";

export { DocSync, type DocSyncOptions, type ReceiveResult } from "./sync";
export { RoomDocState, type BatchResult, type RoomDocStateOptions } from "./room";
export { rebaseSnapshots } from "./undo";
export { colorForUser, initials, throttle, USER_COLORS, type ThrottledFunction } from "./presence";

export {
  MAX_NODE_DEPTH,
  MAX_NODES_PER_PAYLOAD,
  MAX_OPS_PER_MESSAGE,
  MAX_STRING_CHARS,
} from "./limits";
