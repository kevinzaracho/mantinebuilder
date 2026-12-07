import { describe, expect, it } from "vite-plus/test";
import {
  CreateInvitationsSchema,
  InvitationEmailSchema,
  InvitableRoleSchema,
  MAX_INVITATION_EMAILS,
  TransferOwnershipSchema,
  UpdateMemberRoleSchema,
} from "@shared/schemas/sharing";

describe("InvitationEmailSchema", () => {
  it("trims and lowercases the address before validating it", () => {
    expect(InvitationEmailSchema.parse("  Ana.Lopez@Example.COM ")).toBe("ana.lopez@example.com");
  });

  it("rejects malformed and empty addresses", () => {
    expect(InvitationEmailSchema.safeParse("ana@").success).toBe(false);
    expect(InvitationEmailSchema.safeParse("").success).toBe(false);
    expect(InvitationEmailSchema.safeParse(`${"a".repeat(250)}@example.com`).success).toBe(false);
  });
});

describe("InvitableRoleSchema", () => {
  it("accepts editor and viewer only, so ownership never comes from an invitation", () => {
    expect(InvitableRoleSchema.parse("editor")).toBe("editor");
    expect(InvitableRoleSchema.parse("viewer")).toBe("viewer");
    expect(InvitableRoleSchema.safeParse("owner").success).toBe(false);
  });
});

describe("CreateInvitationsSchema", () => {
  it("requires between one and twenty addresses and a role", () => {
    expect(
      CreateInvitationsSchema.safeParse({ emails: ["a@example.com"], role: "viewer" }).success,
    ).toBe(true);
    expect(CreateInvitationsSchema.safeParse({ emails: [], role: "viewer" }).success).toBe(false);

    const full = Array.from(
      { length: MAX_INVITATION_EMAILS },
      (_, index) => `u${index}@example.com`,
    );
    expect(CreateInvitationsSchema.safeParse({ emails: full, role: "viewer" }).success).toBe(true);
    expect(
      CreateInvitationsSchema.safeParse({ emails: [...full, "extra@example.com"], role: "viewer" })
        .success,
    ).toBe(false);

    expect(CreateInvitationsSchema.safeParse({ emails: ["a@example.com"] }).success).toBe(false);
  });

  it("returns the normalized addresses", () => {
    const parsed = CreateInvitationsSchema.parse({ emails: [" B@Example.com"], role: "editor" });
    expect(parsed).toEqual({ emails: ["b@example.com"], role: "editor" });
  });
});

describe("UpdateMemberRoleSchema and TransferOwnershipSchema", () => {
  it("only moves a member between editor and viewer", () => {
    expect(UpdateMemberRoleSchema.safeParse({ role: "viewer" }).success).toBe(true);
    expect(UpdateMemberRoleSchema.safeParse({ role: "owner" }).success).toBe(false);
  });

  it("needs a cuid user id to transfer ownership to", () => {
    expect(TransferOwnershipSchema.safeParse({ userId: "cabcdefghijklmnopqrstuvwx" }).success).toBe(
      true,
    );
    expect(TransferOwnershipSchema.safeParse({ userId: "" }).success).toBe(false);
    expect(TransferOwnershipSchema.safeParse({}).success).toBe(false);
  });
});
