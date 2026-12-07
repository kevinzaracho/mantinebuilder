import { describe, it, expect } from "vite-plus/test";
import { MAX_INVITATION_EMAILS } from "@shared/schemas/sharing";
import { mergeEmails, parseEmailInput } from "./emails";

describe("parseEmailInput", () => {
  it("splits pasted text on commas, semicolons, spaces and new lines", () => {
    const result = parseEmailInput(
      "ana@example.com, luis@example.com;\nmaria@example.com  sofia@example.com",
    );

    expect(result.valid).toEqual([
      "ana@example.com",
      "luis@example.com",
      "maria@example.com",
      "sofia@example.com",
    ]);
    expect(result.invalid).toEqual([]);
  });

  it("lowercases and de-duplicates addresses", () => {
    const result = parseEmailInput("Ana@Example.com ana@example.com");

    expect(result.valid).toEqual(["ana@example.com"]);
  });

  it("keeps tokens that are not addresses as invalid, as typed", () => {
    const result = parseEmailInput("ana@example.com nope, @broken, ");

    expect(result.valid).toEqual(["ana@example.com"]);
    expect(result.invalid).toEqual(["nope", "@broken"]);
  });

  it("returns nothing for blank input", () => {
    expect(parseEmailInput("  , ;  ")).toEqual({ valid: [], invalid: [] });
  });
});

describe("mergeEmails", () => {
  it("adds new addresses after the ones already listed", () => {
    expect(mergeEmails(["a@example.com"], ["b@example.com"])).toEqual({
      emails: ["a@example.com", "b@example.com"],
      overflow: 0,
    });
  });

  it("skips addresses that are already in the list", () => {
    expect(mergeEmails(["a@example.com"], ["a@example.com"]).emails).toEqual(["a@example.com"]);
  });

  it("stops at the request limit and counts what did not fit", () => {
    const full = Array.from(
      { length: MAX_INVITATION_EMAILS },
      (_, index) => `user${index}@example.com`,
    );
    const result = mergeEmails(full, ["extra1@example.com", "extra2@example.com"]);

    expect(result.emails).toHaveLength(MAX_INVITATION_EMAILS);
    expect(result.overflow).toBe(2);
  });
});
