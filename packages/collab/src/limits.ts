/** Limits enforced by the wire schemas (see schemas.ts). */
export const MAX_NODE_DEPTH = 40;
export const MAX_NODES_PER_PAYLOAD = 2000;
export const MAX_OPS_PER_MESSAGE = 200;
export const MAX_STRING_CHARS = 20000;

/**
 * The page diff inserts a whole subtree in one op only when it has at most this many nodes.
 * Larger subtrees are inserted shell-first and their children are inserted by later ops, so a
 * single op never approaches MAX_NODES_PER_PAYLOAD.
 */
export const FULL_INSERT_NODE_LIMIT = 500;
