import { describe, expect, it } from "vitest";
import { clientIp } from "./http";

const req = (xff?: string) => new Request("http://x/", { headers: xff ? { "x-forwarded-for": xff } : {} });

describe("clientIp", () => {
  it("takes the address our load balancer appended, not one the client sent", () => {
    expect(clientIp(req("6.6.6.6, 1.2.3.4"), 1)).toBe("1.2.3.4");
    expect(clientIp(req("6.6.6.6, 1.2.3.4, 10.0.0.1"), 2)).toBe("1.2.3.4");
  });
  it("is unknown without the header, with too few hops, or when proxies aren't trusted", () => {
    expect(clientIp(req(), 1)).toBe("unknown");
    expect(clientIp(req("1.2.3.4"), 2)).toBe("unknown");
    expect(clientIp(req("1.2.3.4"), 0)).toBe("unknown");
  });
});
