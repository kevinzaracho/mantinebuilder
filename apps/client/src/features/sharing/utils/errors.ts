import { ApiClientError } from "@lib/api/api-client";

/**
 * Maps a failed sharing request to a translation key in the `sharing` namespace. The server
 * sends English messages, so the UI shows translated text chosen by status instead.
 */
export function sharingErrorKey(error: unknown, context: "default" | "accept" = "default"): string {
  if (!(error instanceof ApiClientError)) {
    return "errors.generic";
  }

  switch (error.status) {
    case 429:
      return "errors.rateLimited";
    case 403:
      return context === "accept" ? "errors.wrongAccount" : "errors.forbidden";
    case 404:
      return "errors.notFound";
    case 409:
      return "errors.alreadyAccepted";
    case 410:
      return "errors.invitationUnavailable";
    default:
      return "errors.generic";
  }
}
