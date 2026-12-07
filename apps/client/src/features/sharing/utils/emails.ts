import { InvitationEmailSchema, MAX_INVITATION_EMAILS } from "@shared/schemas/sharing";

/** Characters that end an address when someone pastes or types several at once. */
const ADDRESS_SEPARATORS = /[\s,;]+/;

export interface ParsedEmailInput {
  /** Valid, lowercased, de-duplicated addresses in the order they were typed. */
  valid: string[];
  /** Tokens that are not addresses, kept as typed so the user can fix them. */
  invalid: string[];
}

/** Splits free text into addresses. The same validation the server applies decides validity. */
export function parseEmailInput(text: string): ParsedEmailInput {
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const token of text.split(ADDRESS_SEPARATORS)) {
    const trimmed = token.trim();
    if (trimmed === "") {
      continue;
    }
    const parsed = InvitationEmailSchema.safeParse(trimmed);
    if (!parsed.success) {
      invalid.push(trimmed);
    } else if (!valid.includes(parsed.data)) {
      valid.push(parsed.data);
    }
  }

  return { valid, invalid };
}

export interface MergedEmails {
  emails: string[];
  /** Addresses that did not fit under the per-request limit. */
  overflow: number;
}

/** Adds addresses to a chip list without duplicates and without going over the request limit. */
export function mergeEmails(current: string[], incoming: string[]): MergedEmails {
  const emails = [...current];
  let overflow = 0;

  for (const email of incoming) {
    if (emails.includes(email)) {
      continue;
    }
    if (emails.length >= MAX_INVITATION_EMAILS) {
      overflow += 1;
      continue;
    }
    emails.push(email);
  }

  return { emails, overflow };
}
