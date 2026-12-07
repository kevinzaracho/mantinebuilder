import { and, count, eq, isNull } from "drizzle-orm";
import { ProjectRole } from "@shared/roles";
import { getDb, type Db } from "../../db/client";
import { project, projectUserMember, user } from "../../db/schema";
import type { AppContext, Env } from "../../env";
import { planOf, projectLimitReached, readPlanLimits, type PlanName } from "./config";

/** Projects the user owns (live memberships of live projects). Members who only edit do not count. */
export async function countOwnedProjects(db: Db, userId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(projectUserMember)
    .innerJoin(project, eq(project.id, projectUserMember.projectId))
    .where(
      and(
        eq(projectUserMember.userId, userId),
        eq(projectUserMember.role, ProjectRole.OWNER),
        isNull(projectUserMember.deletedAt),
        isNull(project.deletedAt),
      ),
    );
  return row?.value ?? 0;
}

/** Plan of a live user, or null when the user does not exist or is deleted. */
export async function storedPlanOf(db: Db, userId: string): Promise<PlanName | null> {
  const row = await db
    .select({ plan: user.plan })
    .from(user)
    .where(and(eq(user.id, userId), isNull(user.deletedAt)))
    .get();
  return row ? planOf(row.plan) : null;
}

export type ProjectLimitDecision =
  | { allowed: true; plan: PlanName; limit: number | null; used: number }
  | { allowed: false; plan: PlanName; limit: number; used: number };

/** Whether the user may create one more project under their plan. Null for an unknown user. */
export async function checkProjectLimit(
  env: Env,
  db: Db,
  userId: string,
): Promise<ProjectLimitDecision | null> {
  const plan = await storedPlanOf(db, userId);
  if (!plan) return null;
  const limit = readPlanLimits(env)[plan].projects;
  const used = await countOwnedProjects(db, userId);
  if (limit !== null && projectLimitReached(used, limit)) {
    return { allowed: false, plan, limit, used };
  }
  return { allowed: true, plan, limit, used };
}

/** The 403 that every project-limit refusal answers with. */
function projectLimitResponse(
  c: AppContext,
  refusal: { plan: PlanName; limit: number; used: number },
): Response {
  return c.json(
    {
      error: true,
      code: "PLAN_LIMIT_PROJECTS",
      message: `Your ${refusal.plan} plan includes ${refusal.limit} projects. Delete one or join the Pro waitlist for more.`,
      details: { plan: refusal.plan, limit: refusal.limit, used: refusal.used },
    },
    403,
  );
}

/**
 * Route guard for project creation. Returns a 403 `PLAN_LIMIT_PROJECTS` response when the user is
 * at the limit of their plan, or null to continue. This is the fast path: the route checks again
 * after the insert (see `rollBackOverLimitProject`), because two requests racing at the limit can
 * both pass this read.
 */
export async function enforceProjectLimit(c: AppContext, userId: string): Promise<Response | null> {
  const decision = await checkProjectLimit(c.env, getDb(c.env), userId);
  if (!decision || decision.allowed) return null;
  return projectLimitResponse(c, decision);
}

/**
 * The race guard, run after the project and its owner membership were inserted. When the user now
 * owns more projects than the plan allows, the project just created is removed again and the 403
 * is returned, so the owned count never ends above the limit. Two racing creations can both be
 * refused at the limit; that is the safe side of the race. Returns null when the insert stands.
 */
export async function rollBackOverLimitProject(
  c: AppContext,
  userId: string,
  projectId: string,
): Promise<Response | null> {
  const db = getDb(c.env);
  const plan = await storedPlanOf(db, userId);
  if (!plan) return null;
  const limit = readPlanLimits(c.env)[plan].projects;
  const owned = await countOwnedProjects(db, userId);
  if (limit === null || owned <= limit) return null;

  await db.batch([
    db.delete(projectUserMember).where(eq(projectUserMember.projectId, projectId)),
    db.delete(project).where(eq(project.id, projectId)),
  ]);
  // Counted before this request: the new project is not one the user keeps.
  return projectLimitResponse(c, { plan, limit, used: owned - 1 });
}

/**
 * Seats a project uses against its plan's collaborator limit: the people who are members other
 * than the owner, and the distinct addresses with an open invitation that has not expired. An
 * accepted invitation is a member already, so it is counted once.
 */
export interface CollaboratorSeats {
  memberSeats: number;
  pendingEmails: ReadonlySet<string>;
}

/**
 * Whether `adding` more seats fit under the limit. Null limits never refuse. Exact at the limit:
 * a project at 3 of 3 refuses the fourth seat, and accepts none of it.
 */
export function collaboratorSeatDecision(input: {
  limit: number | null;
  used: number;
  adding: number;
}): { allowed: true } | { allowed: false; limit: number; used: number } {
  if (input.limit === null || input.used + input.adding <= input.limit) {
    return { allowed: true };
  }
  return { allowed: false, limit: input.limit, used: input.used };
}
