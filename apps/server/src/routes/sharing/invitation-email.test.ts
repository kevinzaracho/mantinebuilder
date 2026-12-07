import { describe, expect, it } from "vite-plus/test";
import {
  buildInvitationEmail,
  escapeHtml,
  invitationLink,
  resolveInvitationLocale,
} from "./invitation-email";

const LINK = "https://app.mantinebuilder.test:5200/invite/abc_DEF-123";

describe("resolveInvitationLocale", () => {
  it("uses Spanish only for es and English for everything else", () => {
    expect(resolveInvitationLocale("es")).toBe("es");
    expect(resolveInvitationLocale("en")).toBe("en");
    expect(resolveInvitationLocale("fr")).toBe("en");
    expect(resolveInvitationLocale(null)).toBe("en");
    expect(resolveInvitationLocale(undefined)).toBe("en");
  });
});

describe("escapeHtml", () => {
  it("escapes markup and quotes", () => {
    expect(escapeHtml(`<img src=x onerror="a('b')">&`)).toBe(
      "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;",
    );
  });
});

describe("invitationLink", () => {
  it("builds /invite/<token> on APP_URL without a trailing slash", () => {
    expect(invitationLink({ APP_URL: "https://app.example.com/" }, "tok")).toBe(
      "https://app.example.com/invite/tok",
    );
    expect(invitationLink({}, "tok")).toBe("/invite/tok");
  });
});

describe("buildInvitationEmail", () => {
  it("writes the English email for an English locale", () => {
    const email = buildInvitationEmail({
      locale: "en",
      inviterName: "ana",
      projectName: "Landing",
      role: "editor",
      link: LINK,
    });

    expect(email.subject).toBe("ana invited you to Landing on Mantine Builder");
    expect(email.text).toContain(
      'ana invited you to the project "Landing" on Mantine Builder, with the editor role.',
    );
    expect(email.text).toContain(`Accept invitation: ${LINK}`);
    expect(email.text).toContain("expires in 14 days");
    expect(email.html).toContain(`href="${LINK}"`);
    expect(email.html).toContain("Accept invitation");
  });

  it("writes the Spanish email in rioplatense for an es locale, with the lector label for viewers", () => {
    const email = buildInvitationEmail({
      locale: "es",
      inviterName: "ana",
      projectName: "Landing",
      role: "viewer",
      link: LINK,
    });

    expect(email.subject).toBe("ana te invitó a Landing en Mantine Builder");
    expect(email.text).toContain(
      'ana te invitó al proyecto "Landing" en Mantine Builder, con rol de lector.',
    );
    expect(email.text).toContain(`Aceptá la invitación: ${LINK}`);
    expect(email.text).toContain("vence en 14 días");
    expect(email.html).toContain("Aceptá la invitación");
  });

  it("falls back to 'Someone' or 'Alguien' when the inviter account is gone", () => {
    const en = buildInvitationEmail({
      locale: "en",
      inviterName: null,
      projectName: "P",
      role: "viewer",
      link: LINK,
    });
    const es = buildInvitationEmail({
      locale: "es",
      inviterName: null,
      projectName: "P",
      role: "viewer",
      link: LINK,
    });

    expect(en.subject).toBe("Someone invited you to P on Mantine Builder");
    expect(es.subject).toBe("Alguien te invitó a P en Mantine Builder");
  });

  it("escapes the project name and inviter in the HTML body but not the plain text", () => {
    const email = buildInvitationEmail({
      locale: "en",
      inviterName: "<b>ana</b>",
      projectName: `Tom & "Jerry"`,
      role: "viewer",
      link: LINK,
    });

    expect(email.html).not.toContain("<b>ana</b>");
    expect(email.html).toContain("&lt;b&gt;ana&lt;/b&gt;");
    expect(email.html).toContain("Tom &amp; &quot;Jerry&quot;");
    expect(email.text).toContain('Tom & "Jerry"');
  });
});
