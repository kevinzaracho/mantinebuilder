/**
 * Nodes on the clipboard. A copied node is written as JSON inside a small envelope, so a paste
 * only ever accepts our own nodes (other text is ignored, not turned into components). Every paste
 * gets fresh ids for the whole subtree, slot props included: a pasted copy never shares an id with
 * the original.
 */

import { randomUuid } from "@mantinebuilder/shared/utils";
import { PageNodeSchema, type PageNode } from "@shared/schemas";
import { ALL_SLOT_PROP_NAMES } from "@shared/constants";

export const CLIPBOARD_KIND = "mantinebuilder.page-node";
export const CLIPBOARD_VERSION = 1;

interface ClipboardEnvelope {
  kind: typeof CLIPBOARD_KIND;
  version: typeof CLIPBOARD_VERSION;
  node: PageNode;
}

/** The clipboard text for a node: JSON with the envelope, ready for `text/plain`. */
export function serializeNode(node: PageNode): string {
  const envelope: ClipboardEnvelope = {
    kind: CLIPBOARD_KIND,
    version: CLIPBOARD_VERSION,
    node,
  };
  return JSON.stringify(envelope);
}

function isPageNodeValue(value: unknown): value is PageNode {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as PageNode).id === "string" &&
    typeof (value as PageNode).type === "string"
  );
}

/**
 * A copy of the node and everything under it, with new ids. `nextId` is injectable for tests; the
 * default is a random UUID like the ones the editor creates.
 */
export function withFreshIds(node: PageNode, nextId: () => string = randomUuid): PageNode {
  let props: Record<string, unknown> | undefined;
  if (node.props) {
    props = { ...node.props };
    for (const propName of ALL_SLOT_PROP_NAMES) {
      const value = props[propName];
      if (isPageNodeValue(value)) {
        props[propName] = withFreshIds(value, nextId);
      }
    }
  }

  const copy: PageNode = {
    ...node,
    id: nextId(),
    children: node.children?.map((child) => withFreshIds(child, nextId)),
  };
  if (props !== undefined) copy.props = props;
  else delete copy.props;
  if (node.meta) copy.meta = { ...node.meta };
  return copy;
}

/**
 * The node on the clipboard text, with fresh ids, or null when the text is not one of ours or the
 * node does not match the page schema.
 */
export function parseNodeText(text: string, nextId: () => string = randomUuid): PageNode | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const envelope = parsed as Partial<ClipboardEnvelope>;
  if (envelope.kind !== CLIPBOARD_KIND || envelope.version !== CLIPBOARD_VERSION) return null;

  const result = PageNodeSchema.safeParse(envelope.node);
  if (!result.success) return null;
  return withFreshIds(result.data, nextId);
}
