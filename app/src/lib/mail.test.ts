import { afterEach, expect, test, vi } from "vitest";
import { type Mail, sendMail, setMailTransport } from "./mail";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); setMailTransport(null); });

test("log driver prints the recipient, subject and text", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await sendMail({ to: "a@example.com", subject: "Hi", text: "Link: https://x/y", html: "<p>x</p>" });
  expect(log.mock.calls.flat().join(" ")).toMatch(/a@example\.com.*Hi[\s\S]*https:\/\/x\/y/);
});

test("a transport set for tests receives the mail unchanged", async () => {
  const sent: Mail[] = [];
  setMailTransport(async (m) => { sent.push(m); });
  await sendMail({ to: "b@example.com", subject: "S", text: "T", html: "H" });
  expect(sent).toEqual([{ to: "b@example.com", subject: "S", text: "T", html: "H" }]);
});

test("resend driver posts the mail to Resend's API with the key", async () => {
  vi.stubEnv("MAIL_DRIVER", "resend");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("MAIL_FROM", "Brand <hi@example.com>");
  vi.resetModules();
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "1" }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  const mod = await import("./mail");
  await mod.sendMail({ to: "c@example.com", subject: "S", text: "T", html: "H" });
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("https://api.resend.com/emails");
  expect((init.headers as Record<string, string>).authorization).toBe("Bearer re_test");
  expect(JSON.parse(init.body as string)).toEqual({ from: "Brand <hi@example.com>", to: ["c@example.com"], subject: "S", text: "T", html: "H" });
});

test("resend driver throws Resend's error message", async () => {
  vi.stubEnv("MAIL_DRIVER", "resend");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.resetModules();
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "domain not verified" }), { status: 403 })));
  const mod = await import("./mail");
  await expect(mod.sendMail({ to: "c@example.com", subject: "S", text: "T", html: "H" })).rejects.toThrow(/domain not verified/);
});

test("with no driver set, a Resend key picks Resend and no key picks log", async () => {
  vi.stubEnv("MAIL_DRIVER", "");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.resetModules();
  expect((await import("./env")).env.mail.driver).toBe("resend");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.resetModules();
  expect((await import("./env")).env.mail.driver).toBe("log");
});
