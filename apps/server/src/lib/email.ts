import type { Db } from "../db/client";
import { createId } from "../db/ids";
import { devEmail } from "../db/schema";
import type { Env } from "../env";
import { logger } from "./logger";

export interface EmailMessage {
  /** Recipient, for example "user@example.com" or "Name <user@example.com>". */
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Sender override. Defaults to MAILGUN_FROM. */
  from?: string;
  /** Sets X-Priority and Importance headers when "high" or "low". */
  priority?: "high" | "normal" | "low";
}

const DEFAULT_MAILGUN_API_URL = "https://api.mailgun.net";

/** Ensures the FROM address is "Name <email>" when only an email is configured. */
export function formatFromAddress(from: string): string {
  if (from.includes("<") && from.includes(">")) {
    return from;
  }
  if (from.includes("@")) {
    return `Mantine Builder <${from}>`;
  }
  return from;
}

/** Mailgun is used only in production with an API key. Everything else is captured locally. */
export function usesMailgun(env: Pick<Env, "ENVIRONMENT" | "MAILGUN_API_KEY">): boolean {
  return env.ENVIRONMENT === "production" && Boolean(env.MAILGUN_API_KEY);
}

/**
 * Sends an email. In production with MAILGUN_API_KEY it posts to the Mailgun HTTP API
 * (same templates and headers as the Node server). Otherwise it logs the message and stores
 * it in the DevEmail table, which `GET /api/dev/emails` exposes to tests and local testing.
 *
 * Throws when Mailgun answers with an error, so callers can report a failed delivery.
 */
export async function sendEmail(env: Env, db: Db, message: EmailMessage): Promise<void> {
  const from = formatFromAddress(message.from ?? env.MAILGUN_FROM ?? "");

  if (!usesMailgun(env)) {
    logger.info("[email] Captured locally (not sent):", {
      to: message.to,
      subject: message.subject,
    });
    await db.insert(devEmail).values({
      id: createId(),
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return;
  }

  const form = new FormData();
  form.append("from", from);
  form.append("to", message.to);
  form.append("subject", message.subject);
  form.append("text", message.text);
  form.append("html", message.html);

  if (message.priority === "high") {
    form.append("h:X-Priority", "1");
    form.append("h:X-MSMail-Priority", "High");
    form.append("h:Importance", "High");
  } else if (message.priority === "low") {
    form.append("h:X-Priority", "5");
    form.append("h:X-MSMail-Priority", "Low");
    form.append("h:Importance", "Low");
  }

  const baseUrl = env.MAILGUN_API_URL || DEFAULT_MAILGUN_API_URL;
  const url = `${baseUrl}/v3/${env.MAILGUN_DOMAIN}/messages`;
  const credentials = btoa(`api:${env.MAILGUN_API_KEY}`);

  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}` },
    body: form,
  });

  if (!response.ok) {
    const errorBody = await response.text();
    logger.error("[email] Mailgun API error:", { status: response.status });
    throw new Error(`Mailgun API error ${response.status}: ${errorBody}`);
  }

  logger.info("[email] Sent via Mailgun API:", { to: message.to, subject: message.subject });
}
