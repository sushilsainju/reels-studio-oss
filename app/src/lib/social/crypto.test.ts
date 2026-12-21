import { expect, test, vi } from "vitest";

test("tokens round-trip, differ each time, and tampering is caught", async () => {
  vi.stubEnv("SOCIAL_ENCRYPTION_KEY", "test-key");
  const { open, seal } = await import("./crypto");
  const a = seal("EAAB-token"), b = seal("EAAB-token");
  expect(a).not.toBe(b);
  expect(a.startsWith("v1:")).toBe(true);
  expect(open(a)).toBe("EAAB-token");
  const parts = a.split(":");
  parts[3] = Buffer.from("other").toString("base64url");
  expect(() => open(parts.join(":"))).toThrow();
});
