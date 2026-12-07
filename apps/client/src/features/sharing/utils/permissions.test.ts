import { describe, it, expect } from "vite-plus/test";
import {
  canChangeMemberRole,
  canRemoveMember,
  canTransferOwnership,
  inviteRolesFor,
  isSameAccount,
} from "./permissions";

const owner = { role: "owner" as const };
const editor = { role: "editor" as const };
const viewer = { role: "viewer" as const };

describe("inviteRolesFor", () => {
  it("lets owners invite editors and viewers", () => {
    expect(inviteRolesFor("owner")).toEqual(["editor", "viewer"]);
  });

  it("lets editors invite viewers only", () => {
    expect(inviteRolesFor("editor")).toEqual(["viewer"]);
  });

  it("gives viewers no invite options", () => {
    expect(inviteRolesFor("viewer")).toEqual([]);
    expect(inviteRolesFor(undefined)).toEqual([]);
  });
});

describe("member actions", () => {
  it("lets only the owner change the role of someone else", () => {
    expect(canChangeMemberRole("owner", editor, false)).toBe(true);
    expect(canChangeMemberRole("owner", viewer, true)).toBe(false);
    expect(canChangeMemberRole("editor", viewer, false)).toBe(false);
    expect(canChangeMemberRole("viewer", viewer, false)).toBe(false);
  });

  it("lets the owner remove other members, and anyone leave unless they own the project", () => {
    expect(canRemoveMember("owner", viewer, false)).toBe(true);
    expect(canRemoveMember("editor", viewer, false)).toBe(false);
    expect(canRemoveMember("editor", editor, true)).toBe(true);
    expect(canRemoveMember("viewer", viewer, true)).toBe(true);
    expect(canRemoveMember("owner", owner, true)).toBe(false);
  });

  it("lets the owner transfer ownership to another member only", () => {
    expect(canTransferOwnership("owner", editor, false)).toBe(true);
    expect(canTransferOwnership("owner", owner, true)).toBe(false);
    expect(canTransferOwnership("editor", viewer, false)).toBe(false);
  });
});

describe("isSameAccount", () => {
  it("compares emails without regard to case or surrounding spaces", () => {
    expect(isSameAccount(" Ana@Example.com ", "ana@example.com")).toBe(true);
    expect(isSameAccount("ana@example.com", "luis@example.com")).toBe(false);
    expect(isSameAccount(undefined, "ana@example.com")).toBe(false);
  });
});
