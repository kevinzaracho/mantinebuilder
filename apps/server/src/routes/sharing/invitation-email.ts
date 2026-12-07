import type { Db } from "../../db/client";
import type { Env } from "../../env";
import { sendEmail } from "../../lib/email";
import type { InvitableRole } from "@shared/types/sharing";
import { INVITATION_EXPIRY_DAYS } from "./rules";

/**
 * Invitation emails. Same plain layout as the other transactional emails (a heading, short
 * paragraphs, one link), with a text alternative. Copy is Spanish (rioplatense) or English,
 * chosen by the invitee's locale or else the inviter's.
 */

export type InvitationEmailLocale = "en" | "es";

interface Copy {
  inviterFallback: string;
  subject: (inviter: string, project: string) => string;
  intro: (inviter: string, project: string, role: string) => string;
  roleLabel: Record<InvitableRole, string>;
  action: string;
  fallback: string;
  expiry: string;
  ignore: string;
}

const COPY: Record<InvitationEmailLocale, Copy> = {
  en: {
    inviterFallback: "Someone",
    subject: (inviter, project) => `${inviter} invited you to ${project} on Mantine Builder`,
    intro: (inviter, project, role) =>
      `${inviter} invited you to the project "${project}" on Mantine Builder, with the ${role} role.`,
    roleLabel: { editor: "editor", viewer: "viewer" },
    action: "Accept invitation",
    fallback: "If the button does not work, copy this link into your browser:",
    expiry: `This invitation expires in ${INVITATION_EXPIRY_DAYS} days.`,
    ignore: "If you did not expect this invitation, you can ignore this email.",
  },
  es: {
    inviterFallback: "Alguien",
    subject: (inviter, project) => `${inviter} te invitó a ${project} en Mantine Builder`,
    intro: (inviter, project, role) =>
      `${inviter} te invitó al proyecto "${project}" en Mantine Builder, con rol de ${role}.`,
    roleLabel: { editor: "editor", viewer: "lector" },
    action: "Aceptá la invitación",
    fallback: "Si el botón no funciona, copiá este enlace en tu navegador:",
    expiry: `La invitación vence en ${INVITATION_EXPIRY_DAYS} días.`,
    ignore: "Si no esperabas esta invitación, podés ignorar este email.",
  },
};

/** Unknown or missing locales fall back to English, the platform default. */
export function resolveInvitationLocale(locale: string | null | undefined): InvitationEmailLocale {
  return locale === "es" ? "es" : "en";
}

/** Escapes text for HTML element content and quoted attribute values. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Public link to the invite page for a token: `${APP_URL}/invite/<token>`. */
export function invitationLink(env: Pick<Env, "APP_URL">, token: string): string {
  const base = (env.APP_URL ?? "").replace(/\/+$/, "");
  return `${base}/invite/${token}`;
}

export interface InvitationEmailInput {
  locale: string | null | undefined;
  /** Inviter's username, or null when that account no longer exists. */
  inviterName: string | null;
  projectName: string;
  role: InvitableRole;
  link: string;
}

export interface InvitationEmailContent {
  subject: string;
  text: string;
  html: string;
}

/** Builds the subject, plain-text and HTML bodies. Pure: no I/O. */
export function buildInvitationEmail(input: InvitationEmailInput): InvitationEmailContent {
  const locale = resolveInvitationLocale(input.locale);
  const copy = COPY[locale];
  const inviter = input.inviterName ?? copy.inviterFallback;
  const roleLabel = copy.roleLabel[input.role];
  const subject = copy.subject(inviter, input.projectName);
  const intro = copy.intro(inviter, input.projectName, roleLabel);
  const closing = `${copy.expiry} ${copy.ignore}`;

  const text = [intro, `${copy.action}: ${input.link}`, closing].join("\n\n");

  const html = `
      <h2>${escapeHtml(subject)}</h2>
      <p>${escapeHtml(intro)}</p>
      <p><a href="${escapeHtml(input.link)}" style="display: inline-block; padding: 10px 18px; background: #228be6; color: #ffffff; text-decoration: none; border-radius: 6px;">${escapeHtml(copy.action)}</a></p>
      <p>${escapeHtml(copy.fallback)}<br><a href="${escapeHtml(input.link)}">${escapeHtml(input.link)}</a></p>
      <p style="color: #868e96;">${escapeHtml(closing)}</p>
    `;

  return { subject, text, html };
}

export interface SendInvitationInput {
  to: string;
  locale: string | null | undefined;
  inviterName: string | null;
  projectName: string;
  role: InvitableRole;
  token: string;
}

/** Sends one invitation email. Throws when delivery fails, so the caller can report it. */
export async function sendInvitationEmail(
  env: Env,
  db: Db,
  input: SendInvitationInput,
): Promise<void> {
  const content = buildInvitationEmail({
    locale: input.locale,
    inviterName: input.inviterName,
    projectName: input.projectName,
    role: input.role,
    link: invitationLink(env, input.token),
  });
  await sendEmail(env, db, {
    to: input.to,
    subject: content.subject,
    text: content.text,
    html: content.html,
  });
}
