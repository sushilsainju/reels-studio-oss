import { afterEach, expect, test, vi } from "vitest";
import { type Mail, sendMail, setMailTransport } from "./mail";

afterEach(() => { vi.restoreAllMocks(); setMailTransport(null); });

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
