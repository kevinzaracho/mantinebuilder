/** Auth app origin, the same one the guards use when they send signed-out users to sign in. */
const authUrl = import.meta.env.VITE_AUTH_URL || "https://auth.example.com";

/** Sign-in or sign-up URL that brings the user back to a path of this app afterwards. */
export function signInUrl(returnPath: string): string {
  return `${authUrl}?redirect=${encodeURIComponent(returnPath)}`;
}

/** Path of the invite page for a link token. */
export function invitePath(token: string): string {
  return `/invite/${encodeURIComponent(token)}`;
}

/** Address of a project, shown in the "Copy link" button. Works for every member. */
export function projectUrl(projectId: string): string {
  return `${window.location.origin}/project/${encodeURIComponent(projectId)}`;
}
