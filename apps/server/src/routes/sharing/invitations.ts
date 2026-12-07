import { and, eq, isNull } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Hono } from "hono";
import { ProjectRole } from "@shared/roles";
import { CreateInvitationsSchema } from "@shared/schemas/sharing";
import type {
  CreateInvitationsResponse,
  InvitableRole,
  InvitedEntry,
  SkippedEntry,
} from "@shared/types/sharing";
import { getDb, type Db } from "../../db/client";
import { createId } from "../../db/ids";
import { projectInvitation } from "../../db/schema";
import type { AppContext, AppEnv } from "../../env";
import { logger } from "../../lib/logger";
import { rateLimitedResponse } from "../../lib/rate-limit";
import { PLAN_FREE, readPlanLimits } from "../plans/config";
import { collaboratorSeatDecision, storedPlanOf } from "../plans/usage";
import { authenticate, parseJsonBody } from "../projects/guards";
import {
  invalidRequest,
  jsonError,
  newInvitationToken,
  normalizeEmail,
  requireProjectAccess,
} from "./common";
import { sendInvitationEmail } from "./invitation-email";
import {
  type InvitationRow,
  type MemberRow,
  findAccount,
  findInvitationInProject,
  findProjectName,
  loadAccountsByEmail,
  loadMemberRows,
  loadOpenInvitationRows,
} from "./queries";
import { INVITATION_EXPIRY_MS, canManageInvitation, isOpenInvitation } from "./rules";
import { consumeInviteQuota } from "./quota";

/**
 * Invitation management: send (or refresh) invitations, revoke them and resend them. Accepting
 * and declining happen on the invite routes, which work from the link token.
 */
export function registerInvitationManagementRoutes(app: Hono<AppEnv>): void {
  app.post("/api/projects/:projectId/invitations", async (c) => {
    const projectId = c.req.param("projectId");
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const access = await requireProjectAccess(c, auth.userId, projectId, ProjectRole.EDITOR);
    if (!access.ok) return access.response;

    const parsed = await parseJsonBody(c, CreateInvitationsSchema);
    if (!parsed.success) {
      return invalidRequest(c, parsed.error);
    }
    const { role } = parsed.data;
    if (access.role === ProjectRole.EDITOR && role !== ProjectRole.VIEWER) {
      return jsonError(c, 403, "Editors can only invite viewers");
    }

    const emails = [...new Set(parsed.data.emails)];
    const db = getDb(c.env);
    const quota = await consumeInviteQuota(c.env, db, auth.userId, emails.length);
    if (!quota.allowed) {
      return rateLimitedResponse(quota.retryAfterSeconds);
    }

    const sender = await findAccount(db, auth.userId);
    const projectName = await findProjectName(db, projectId);
    if (!sender || projectName === undefined) {
      return jsonError(c, 404, "Project not found");
    }

    const members = await loadMemberRows(db, projectId);
    const memberEmails = new Set(members.map((row) => normalizeEmail(row.email)));
    const openRows = await loadOpenInvitationRows(db, projectId);
    const openByEmail = newestOpenByEmail(openRows);

    // The owner's plan decides how many collaborators a project may have (see plans/usage.ts).
    const seats = await collaboratorRefusal(c, db, {
      members,
      memberEmails,
      openRows,
      emails,
    });
    if (seats) return seats;

    const localeByEmail = new Map(
      (await loadAccountsByEmail(db, emails)).map((account) => [
        normalizeEmail(account.email),
        account.locale,
      ]),
    );

    const now = new Date();
    const expiresAt = new Date(now.getTime() + INVITATION_EXPIRY_MS);
    const skipped: SkippedEntry[] = [];
    const writes: BatchItem<"sqlite">[] = [];
    const outgoing: Array<{ id: string; email: string; token: string }> = [];

    for (const email of emails) {
      if (memberEmails.has(email)) {
        skipped.push({ email, reason: "already_member" });
        continue;
      }
      const existing = openByEmail.get(email);
      if (existing && !canManageInvitation(access.role, auth.userId, existing)) {
        skipped.push({ email, reason: "already_invited" });
        continue;
      }

      const { token, tokenHash } = await newInvitationToken();
      if (existing) {
        // Refresh the open invitation: new link, new expiry, requested role. Keeps its sender.
        writes.push(
          db
            .update(projectInvitation)
            .set({ role, tokenHash, expiresAt })
            .where(eq(projectInvitation.id, existing.id)),
        );
        outgoing.push({ id: existing.id, email, token });
      } else {
        const id = createId();
        writes.push(
          db.insert(projectInvitation).values({
            id,
            projectId,
            email,
            role,
            tokenHash,
            invitedById: auth.userId,
            expiresAt,
          }),
        );
        outgoing.push({ id, email, token });
      }
    }

    try {
      if (writes.length > 0) {
        await db.batch(writes as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
      }
    } catch (error) {
      logger.error("[sharing/invitations] Error saving invitations:", error);
      return jsonError(c, 500, "Unable to create invitations");
    }

    const delivered = await Promise.all(
      outgoing.map((item) =>
        deliver(c, db, {
          to: item.email,
          locale: localeByEmail.get(item.email) ?? sender.locale,
          inviterName: sender.username,
          projectName,
          role,
          token: item.token,
        }),
      ),
    );

    const invited: InvitedEntry[] = [];
    outgoing.forEach((item, index) => {
      if (delivered[index]) {
        invited.push({ id: item.id, email: item.email, role, expiresAt: expiresAt.toISOString() });
      } else {
        // The invitation row stays, so the owner can resend it.
        skipped.push({ email: item.email, reason: "email_failed" });
      }
    });

    const body: CreateInvitationsResponse = { invited, skipped };
    return c.json(body, 200);
  });

  app.delete("/api/projects/:projectId/invitations/:invitationId", async (c) => {
    const projectId = c.req.param("projectId");
    const invitationId = c.req.param("invitationId");
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const access = await requireProjectAccess(c, auth.userId, projectId, ProjectRole.EDITOR);
    if (!access.ok) return access.response;

    const db = getDb(c.env);
    const invitation = await findInvitationInProject(db, projectId, invitationId);
    if (!invitation || !isOpenInvitation(invitation)) {
      return jsonError(c, 404, "Invitation not found");
    }
    if (!canManageInvitation(access.role, auth.userId, invitation)) {
      return jsonError(c, 403, "Editors can only manage viewer invitations they sent");
    }

    try {
      await db
        .update(projectInvitation)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(projectInvitation.id, invitationId),
            isNull(projectInvitation.acceptedAt),
            isNull(projectInvitation.revokedAt),
          ),
        );
    } catch (error) {
      logger.error("[sharing/invitations] Error revoking invitation:", error);
      return jsonError(c, 500, "Unable to revoke invitation");
    }

    return c.body(null, 204);
  });

  app.post("/api/projects/:projectId/invitations/:invitationId/resend", async (c) => {
    const projectId = c.req.param("projectId");
    const invitationId = c.req.param("invitationId");
    const auth = await authenticate(c);
    if (!auth.ok) return auth.response;

    const access = await requireProjectAccess(c, auth.userId, projectId, ProjectRole.EDITOR);
    if (!access.ok) return access.response;

    const db = getDb(c.env);
    const invitation = await findInvitationInProject(db, projectId, invitationId);
    if (!invitation || !isOpenInvitation(invitation)) {
      return jsonError(c, 404, "Invitation not found");
    }
    if (!canManageInvitation(access.role, auth.userId, invitation)) {
      return jsonError(c, 403, "Editors can only manage viewer invitations they sent");
    }

    const quota = await consumeInviteQuota(c.env, db, auth.userId, 1);
    if (!quota.allowed) {
      return rateLimitedResponse(quota.retryAfterSeconds);
    }

    const sender = await findAccount(db, auth.userId);
    const projectName = await findProjectName(db, projectId);
    if (!sender || projectName === undefined) {
      return jsonError(c, 404, "Project not found");
    }

    // Email first, then rotate the token: when delivery fails, the link already sent still works.
    const { token, tokenHash } = await newInvitationToken();
    const expiresAt = new Date(Date.now() + INVITATION_EXPIRY_MS);
    const [account] = await loadAccountsByEmail(db, [invitation.email]);
    try {
      await sendInvitationEmail(c.env, db, {
        to: invitation.email,
        locale: account?.locale ?? sender.locale,
        inviterName: sender.username,
        projectName,
        role: invitation.role as InvitableRole,
        token,
      });
    } catch (error) {
      logger.error("[sharing/invitations] Error resending invitation email:", error);
      return jsonError(c, 500, "Unable to send invitation email");
    }

    try {
      await db
        .update(projectInvitation)
        .set({ tokenHash, expiresAt })
        .where(
          and(
            eq(projectInvitation.id, invitationId),
            isNull(projectInvitation.acceptedAt),
            isNull(projectInvitation.revokedAt),
          ),
        );
    } catch (error) {
      logger.error("[sharing/invitations] Error rotating invitation token:", error);
      return jsonError(c, 500, "Unable to resend invitation");
    }

    return c.json(
      {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        expiresAt: expiresAt.toISOString(),
      },
      200,
    );
  });
}

/**
 * The collaborator limit of the project's owner plan. Seats in use are the members other than the
 * owner plus the distinct addresses with an open, unexpired invitation. The request needs one seat
 * for each address that is neither a member nor already invited. Null when the request fits.
 */
async function collaboratorRefusal(
  c: AppContext,
  db: Db,
  input: {
    members: MemberRow[];
    memberEmails: ReadonlySet<string>;
    openRows: InvitationRow[];
    emails: string[];
  },
): Promise<Response | null> {
  const now = Date.now();
  const owner = input.members.find((row) => row.role === ProjectRole.OWNER);
  const plan = (owner ? await storedPlanOf(db, owner.userId) : null) ?? PLAN_FREE;
  const limit = readPlanLimits(c.env)[plan].collaboratorsPerProject;

  const memberSeats = input.members.filter((row) => row.role !== ProjectRole.OWNER).length;
  const pending = new Set(
    input.openRows
      .filter(
        (row) =>
          row.expiresAt.getTime() > now && !input.memberEmails.has(normalizeEmail(row.email)),
      )
      .map((row) => normalizeEmail(row.email)),
  );
  const adding = input.emails.filter(
    (email) => !input.memberEmails.has(email) && !pending.has(email),
  ).length;

  const decision = collaboratorSeatDecision({
    limit,
    used: memberSeats + pending.size,
    adding,
  });
  if (decision.allowed) return null;
  return c.json(
    {
      error: true,
      code: "PLAN_LIMIT_COLLABORATORS",
      message: `Your ${plan} plan includes ${decision.limit} collaborators per project. Remove someone or cancel an invitation, or join the Pro waitlist for more.`,
      details: { plan, limit: decision.limit, used: decision.used, adding },
    },
    403,
  );
}

/** Newest open invitation per email. The list arrives newest first, so the first wins. */
function newestOpenByEmail(rows: InvitationRow[]): Map<string, InvitationRow> {
  const map = new Map<string, InvitationRow>();
  for (const row of rows) {
    if (!map.has(row.email)) {
      map.set(row.email, row);
    }
  }
  return map;
}

/** Sends one invitation email and reports whether it went out. Failures are logged, not thrown. */
async function deliver(
  c: { env: AppEnv["Bindings"] },
  db: Db,
  input: {
    to: string;
    locale: string | null | undefined;
    inviterName: string | null;
    projectName: string;
    role: InvitableRole;
    token: string;
  },
): Promise<boolean> {
  try {
    await sendInvitationEmail(c.env, db, input);
    return true;
  } catch (error) {
    logger.error("[sharing/invitations] Invitation email failed:", error);
    return false;
  }
}
