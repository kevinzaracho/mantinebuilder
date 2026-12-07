import { describe, expect, it } from "vite-plus/test";
import { canManageInvitation, invitationStatus, isOpenInvitation, roleAfterAccept } from "./rules";

const NOW = new Date("2026-10-28T12:00:00Z");
const LATER = new Date(NOW.getTime() + 60_000);
const EARLIER = new Date(NOW.getTime() - 60_000);

describe("invitationStatus", () => {
  it("is pending while open and not yet expired", () => {
    expect(invitationStatus({ acceptedAt: null, revokedAt: null, expiresAt: LATER }, NOW)).toBe(
      "pending",
    );
  });

  it("is expired once expiresAt is not in the future", () => {
    expect(invitationStatus({ acceptedAt: null, revokedAt: null, expiresAt: EARLIER }, NOW)).toBe(
      "expired",
    );
    expect(invitationStatus({ acceptedAt: null, revokedAt: null, expiresAt: NOW }, NOW)).toBe(
      "expired",
    );
  });

  it("is revoked when revokedAt is set", () => {
    expect(invitationStatus({ acceptedAt: null, revokedAt: EARLIER, expiresAt: LATER }, NOW)).toBe(
      "revoked",
    );
  });

  it("is accepted when acceptedAt is set, even if it is also past expiry", () => {
    expect(
      invitationStatus({ acceptedAt: EARLIER, revokedAt: null, expiresAt: EARLIER }, NOW),
    ).toBe("accepted");
  });
});

describe("isOpenInvitation", () => {
  it("is open only when neither accepted nor revoked", () => {
    expect(isOpenInvitation({ acceptedAt: null, revokedAt: null })).toBe(true);
    expect(isOpenInvitation({ acceptedAt: NOW, revokedAt: null })).toBe(false);
    expect(isOpenInvitation({ acceptedAt: null, revokedAt: NOW })).toBe(false);
  });
});

describe("canManageInvitation", () => {
  it("lets owners manage any invitation", () => {
    expect(canManageInvitation("owner", "u1", { role: "editor", invitedById: "u2" })).toBe(true);
    expect(canManageInvitation("owner", "u1", { role: "viewer", invitedById: null })).toBe(true);
  });

  it("lets editors manage only viewer invitations they sent", () => {
    expect(canManageInvitation("editor", "u1", { role: "viewer", invitedById: "u1" })).toBe(true);
    expect(canManageInvitation("editor", "u1", { role: "viewer", invitedById: "u2" })).toBe(false);
    expect(canManageInvitation("editor", "u1", { role: "editor", invitedById: "u1" })).toBe(false);
    expect(canManageInvitation("editor", "u1", { role: "viewer", invitedById: null })).toBe(false);
  });

  it("never lets viewers manage invitations", () => {
    expect(canManageInvitation("viewer", "u1", { role: "viewer", invitedById: "u1" })).toBe(false);
  });
});

describe("roleAfterAccept", () => {
  it("grants the invited role when there is no membership", () => {
    expect(roleAfterAccept(null, "viewer")).toBe("viewer");
    expect(roleAfterAccept(null, "editor")).toBe("editor");
  });

  it("upgrades an active viewer to an invited editor", () => {
    expect(roleAfterAccept("viewer", "editor")).toBe("editor");
  });

  it("keeps a higher active role instead of lowering it", () => {
    expect(roleAfterAccept("editor", "viewer")).toBe("editor");
    expect(roleAfterAccept("owner", "viewer")).toBe("owner");
    expect(roleAfterAccept("editor", "editor")).toBe("editor");
  });
});
