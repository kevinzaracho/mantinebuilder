# Phase 2 · Shared projects (invitations, members, roles)

Read `docs/v5/README.md` first. Phase 1 is merged: the API is a Hono Worker in `apps/server`
(D1 via Drizzle, see `apps/server/src/db/schema.ts`, which already has `ProjectInvitation`), the
frontends are on Mantine 9 / Vite+.

**You own:** `apps/server/src/routes/sharing/**` (new), the route registration lines you add in
`apps/server/src/app.ts`, sharing email templates in the server email module,
`apps/server/test/sharing*.test.ts`, `packages/shared/src/schemas/sharing.ts` +
`packages/shared/src/types/sharing.ts` (new, exported from the package index), and in
`apps/client`: `src/features/sharing/**` (new), the invite route, and the minimal mount points
(Share button in the project header and the page/theme editor headers, invitations section on the
start page, member avatars on project cards). i18n keys in a new `sharing` namespace (en + es).

## Roles

`owner` > `editor` > `viewer` (`packages/shared/src/roles.ts`). Exactly one owner per project.
- Owner: everything, including roles, removing members, transferring ownership, deleting.
- Editor: edit content; invite **viewers**; see members and pending invitations.
- Viewer: read-only; sees members.

## API (all JSON, cookie auth, same error shape as the rest of the API)

| Method & path | Who | Notes |
|---|---|---|
| `GET /api/projects/:projectId/members` | member | `{ members: [{ userId, username, email, avatarUrl, role, joinedAt }], invitations: [...] }` (invitations only for owner/editor) |
| `POST /api/projects/:projectId/invitations` | owner (any role), editor (viewer only) | `{ emails: string[] (1–20), role }`. Per email: already a member → reported in `skipped`; pending invitation → refresh token + resend; else create. Token: 32 random bytes base64url, stored as SHA-256; expires in 14 days. Sends the invitation email (link `${APP_URL}/invite/<token>`). Rate limited. Response `{ invited: [...], skipped: [{ email, reason }] }` |
| `DELETE /api/projects/:projectId/invitations/:invitationId` | owner, editor (own viewer invites) | revoke |
| `POST /api/projects/:projectId/invitations/:invitationId/resend` | same | new token, resend, rate limited |
| `GET /api/invitations` | authenticated | pending invitations for the current user's email (for the start page) |
| `GET /api/invitations/:token` | anyone | `{ status: "pending" \| "accepted" \| "expired" \| "revoked", projectName, inviter: { name, avatarUrl }, role, email }`; never leaks other data |
| `POST /api/invitations/:token/accept` | authenticated, email must match (case-insensitive) | creates membership (or upgrades role if higher), marks accepted, returns `{ projectId }` |
| `POST /api/invitations/:token/decline` | authenticated, email matches | |
| `PATCH /api/projects/:projectId/members/:userId` | owner | `{ role: "editor" \| "viewer" }`; cannot change own role |
| `DELETE /api/projects/:projectId/members/:userId` | owner (anyone but self) or the member themself (leave) | owner cannot leave without transferring |
| `POST /api/projects/:projectId/transfer-ownership` | owner | `{ userId }` (must be a member) → target becomes owner, previous owner becomes editor; atomic (`db.batch`) |

Also extend (additively) `GET /api/projects/list` items with `role`, `memberCount` and
`members` (first 5: `{ userId, username, avatarUrl }`) so project cards can show avatars.

After membership changes, call the realtime room hook if it exists
(`notifyRoom(env, projectId, { kind: "members-changed" })` — create a no-op helper in
`apps/server/src/lib/room-notify.ts` that the realtime workstream will implement).

Emails: invitation email in the invitee's locale if they have an account, else the inviter's,
same visual style as the existing emails, plain-text alternative.

## Frontend (`apps/client`)

- **Share dialog** (Figma-like), opened from a `Share` button (primary, with the members avatar
  stack next to it) in the project header and both editor headers:
  - Email input that turns entries into chips (comma/Enter/paste of many), role select, Invite.
  - Members list: avatar, name, email, "You" badge, role select (owner only), remove/leave via
    menu with confirmation, transfer ownership (owner).
  - Pending invitations: email, role, sent date, resend, revoke.
  - "Copy link" (project URL; works for members).
  - Local (guest/IndexedDB) projects: explain that sharing needs the cloud and offer the
    existing "upload to cloud" flow.
  - Viewers see the list read-only.
- **Invite page** `/invite/:token` (works logged out: shows project/inviter/role and a button to
  sign in/up with a `redirect` back; logged in: Accept/Decline; wrong account: explain and offer
  to switch account).
- **Start page:** "Invitations" section with accept/decline when there are pending ones.
- **Project cards / lists:** member avatar stack and role badge (Owner/Editor/Viewer).
- **Viewer mode:** when the current user is a viewer, editors are read-only: hide/disable
  editing affordances, show a "View only" badge. Check how roles are already exposed to the
  client (project details response) and reuse it.
- Replace the old stubs `features/projects/components/MembersInvite.tsx`,
  `ProjectMembers.tsx`, `ProjectMembersList.tsx` with the new feature (remove dead code).
- TanStack Query hooks with optimistic updates where natural; notifications for success/errors.
- Accessibility: every icon button has an `aria-label`; dialog has a title; keyboard works.

## Tests

- Server integration tests for every endpoint and every permission rule above (owner/editor/
  viewer/non-member/anonymous), expiry, revoke, resend, email mismatch, accept upgrades role,
  transfer ownership atomicity, list additions.
- Client component tests (Vitest + Testing Library) for the share dialog (chips input, invite,
  role change, remove) and the invite page states, mocking the API layer.

## Verification

`pnpm exec vp check` (0 errors in files you touched), `pnpm exec vp test` (all green),
`pnpm --filter @mantinebuilder/client build`. Report real counts.

## Status after the server run (read before building the frontend)

The server part is merged (`apps/server/src/routes/sharing/**`, tests in `apps/server/test`).
Differences from the table above that the UI must follow:
- Invitations grant `editor` or `viewer` only (never owner).
- `POST /api/projects/:id/invitations` → `{ invited: [{ id, email, role, expiresAt }],
  skipped: [{ email, reason: "already_member" | "already_invited" | "email_failed" }] }`.
- Members response invitations carry `{ id, email, role, status, invitedBy, createdAt, expiresAt,
  canManage }` (`canManage` tells the UI whether revoke/resend are allowed).
- Start page can accept/decline by id: `POST /api/invitations/by-id/:invitationId/accept|decline`.
- `GET /api/invitations` returns an array `[{ id, projectId, projectName, role, inviter,
  createdAt, expiresAt }]`.
- Accept: 200 (also when repeating as the same member), 409 (another account's invitation),
  410 (revoked/expired). Delete member/invitation → 204.
- Project list items have `role`, `memberCount`, `members` — type `ProjectListSharingFields` in
  `packages/shared/src/types/sharing.ts` (extend `ProjectListItem` with it when you touch types).
