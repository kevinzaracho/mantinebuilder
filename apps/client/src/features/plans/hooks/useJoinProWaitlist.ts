import { useMutation } from "@tanstack/react-query";
import { joinProWaitlist, type JoinWaitlistInput } from "../api/plans-api";

/** Adds an email to the Pro waitlist. Retries are off (the app's mutation default). */
export function useJoinProWaitlist() {
  return useMutation({
    mutationKey: ["plans", "waitlist"],
    mutationFn: (input: JoinWaitlistInput) => joinProWaitlist(input),
  });
}
