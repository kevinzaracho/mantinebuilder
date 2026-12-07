/**
 * Builds the user message for one request: the words, the attached images and the context the
 * agent needs (what is selected, whether the page is empty). Pure: the UI reads the editor state
 * and passes it in.
 */

import type Anthropic from "@anthropic-ai/sdk";

export type AiImageMediaType = "image/png" | "image/jpeg" | "image/webp" | "image/gif";

export interface AiImage {
  mediaType: AiImageMediaType;
  /** Base64 without a data: prefix. */
  data: string;
}

export interface UserMessageInput {
  text: string;
  images?: readonly AiImage[] | undefined;
  /** The selected element, when the request is about one. */
  selected?: { id: string; type: string } | null | undefined;
  /** True for a page with no elements yet. */
  pageIsEmpty?: boolean | undefined;
}

export function buildUserMessage(
  input: UserMessageInput,
): Anthropic.Beta.Messages.BetaMessageParam {
  const content: Anthropic.Beta.Messages.BetaContentBlockParam[] = [];
  for (const image of input.images ?? []) {
    content.push({
      type: "image",
      source: { type: "base64", media_type: image.mediaType, data: image.data },
    });
  }
  content.push({ type: "text", text: composeText(input) });
  return { role: "user", content };
}

function composeText(input: UserMessageInput): string {
  const lines: string[] = [];
  if (input.pageIsEmpty) {
    lines.push("The page is empty.");
  }
  if (input.selected) {
    lines.push(
      `The user selected the ${input.selected.type} element with id ${input.selected.id}. ` +
        "Change that element and what is inside it, unless the request clearly means the whole page.",
    );
  }
  if (input.images && input.images.length > 0) {
    lines.push(
      input.images.length === 1
        ? "The attached image is the reference."
        : `The ${input.images.length} attached images are the reference.`,
    );
  }
  lines.push(input.text.trim());
  return lines.join("\n\n");
}
