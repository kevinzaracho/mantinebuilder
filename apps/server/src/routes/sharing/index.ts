import type { Hono } from "hono";
import type { AppEnv } from "../../env";
import { registerInvitationLinkRoutes } from "./invitation-links";
import { registerInvitationManagementRoutes } from "./invitations";
import { registerMemberRoutes } from "./members";

/** Registers every sharing route: members, roles, ownership, invitations and invite links. */
export function registerSharingRoutes(app: Hono<AppEnv>): void {
  registerMemberRoutes(app);
  registerInvitationManagementRoutes(app);
  registerInvitationLinkRoutes(app);
}
