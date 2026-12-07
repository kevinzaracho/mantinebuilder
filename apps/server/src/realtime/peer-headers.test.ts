import { describe, expect, it } from "vite-plus/test";
import { decodePeerHeader, encodePeerHeader, toRoomRole } from "./peer-headers";
import { parseRoomNotice } from "./events";
import { docId } from "./doc-store";

describe("trusted peer header", () => {
  it("round-trips the identity the route vouches for", () => {
    const peer = { userId: "u1", name: "ana", avatarUrl: null, role: "editor" as const };
    expect(decodePeerHeader(encodePeerHeader(peer))).toEqual(peer);
  });

  it("ignores missing, malformed and out-of-shape values", () => {
    expect(decodePeerHeader(null)).toBeNull();
    expect(decodePeerHeader("{bad")).toBeNull();
    expect(
      decodePeerHeader(
        JSON.stringify({ userId: "u1", name: "ana", avatarUrl: null, role: "admin" }),
      ),
    ).toBeNull();
    expect(
      decodePeerHeader(JSON.stringify({ userId: "", name: "ana", avatarUrl: null, role: "owner" })),
    ).toBeNull();
  });

  it("maps only the three project roles", () => {
    expect(toRoomRole("owner")).toBe("owner");
    expect(toRoomRole("viewer")).toBe("viewer");
    expect(toRoomRole("")).toBeNull();
    expect(toRoomRole(null)).toBeNull();
  });
});

describe("room notices", () => {
  it("accepts the three events and rejects anything else", () => {
    expect(parseRoomNotice({ projectId: "p", event: { kind: "members-changed" } })).not.toBeNull();
    expect(
      parseRoomNotice({ projectId: "p", event: { kind: "doc-changed", doc: "page:x" } }),
    ).not.toBeNull();
    expect(
      parseRoomNotice({ projectId: "p", event: { kind: "doc-deleted", doc: "theme:t" } }),
    ).not.toBeNull();
    expect(
      parseRoomNotice({ projectId: "p", event: { kind: "doc-changed", doc: "user:x" } }),
    ).toBeNull();
    expect(parseRoomNotice({ projectId: "p", event: { kind: "wipe" } })).toBeNull();
    expect(parseRoomNotice({ event: { kind: "members-changed" } })).toBeNull();
  });

  it("extracts the id from a doc key", () => {
    expect(docId("page:clx123")).toBe("clx123");
    expect(docId("theme:a:b")).toBe("a:b");
  });
});
