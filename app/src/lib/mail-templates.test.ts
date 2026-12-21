import { describe, expect, test } from "vitest";
import { BRAND_NAME } from "./brand";
import { resetPasswordMail, verifyEmailMail } from "./mail-templates";

const url = "https://app.example.com/api/auth/verify?token=abc&callbackURL=%2Fprojects";

describe.each([
  ["verify", verifyEmailMail, "इमेल पुष्टि गर्नुहोस् / Confirm your email"],
  ["reset", resetPasswordMail, "पासवर्ड रिसेट / Reset your password"],
] as const)("%s mail", (_, make, subject) => {
  const mail = make("u@example.com", "Sita", url);

  test("goes to the user with the bilingual subject", () => {
    expect(mail.to).toBe("u@example.com");
    expect(mail.subject).toBe(subject);
  });

  test("text and html carry the exact link, the name and the brand", () => {
    expect(mail.text).toContain(url);
    expect(mail.html).toContain(url.replaceAll("&", "&amp;"));
    for (const body of [mail.text, mail.html]) {
      expect(body).toContain("Sita");
      expect(body).toContain(BRAND_NAME);
    }
  });

  test("Nepali comes before English", () => {
    const ne = mail.text.search(/[\u0900-\u097F]/);
    const en = mail.text.search(/\b(Hi|Hello)\b/);
    expect(ne).toBeGreaterThanOrEqual(0);
    expect(en).toBeGreaterThan(ne);
  });

  test("html escapes the name", () => {
    const html = make("u@example.com", "<b>x</b>", url).html;
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).not.toContain("<b>x</b>");
  });
});

test("reset mail says the link expires in one hour", () => {
  const { text, html } = resetPasswordMail("u@example.com", "Sita", url);
  for (const body of [text, html]) {
    expect(body).toContain("एक घण्टा");
    expect(body).toContain("1 hour");
  }
});
