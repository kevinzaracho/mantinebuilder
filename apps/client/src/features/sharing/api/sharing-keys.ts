/** Query keys for the sharing feature. Project-level keys are shared with the projects feature. */
export const sharingKeys = {
  members: (projectId: string) => ["sharing", "members", projectId] as const,
  myInvitations: () => ["sharing", "my-invitations"] as const,
  invitePreview: (token: string) => ["sharing", "invite", token] as const,
};

export const projectListKey = ["projects/list"] as const;

export function projectDetailsKey(projectId: string) {
  return ["project-details", projectId] as const;
}
