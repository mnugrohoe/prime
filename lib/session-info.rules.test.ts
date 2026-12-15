import { describe, expect, it } from "vitest";
import { deviceName, isStale, originOf } from "./session-info.rules";

const headers = (values: Record<string, string>) => ({ get: (name: string) => values[name] ?? null });

describe("session info", () => {
  it("names the browser and system", () => {
    expect(deviceName("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36")).toBe("Chrome · Android");
    expect(deviceName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe("Safari · iPhone");
    expect(deviceName("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36 Edg/130.0")).toBe("Edge · Windows");
    expect(deviceName("curl/8.0")).toBeNull();
    expect(deviceName(null)).toBeNull();
  });
  it("reads the origin the host sends, and nothing without it", () => {
    expect(originOf(headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1", "x-vercel-ip-city": "South%20Tangerang", "x-vercel-ip-country": "ID" }))).toMatchObject({ ip: "203.0.113.7", city: "South Tangerang", country: "ID", region: null });
    expect(originOf(headers({}))).toEqual({ userAgent: null, ip: null, city: null, region: null, country: null });
  });
  it("writes last seen at most every 15 minutes", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    expect(isStale(new Date("2026-12-15T09:50:00Z"), now)).toBe(false);
    expect(isStale(new Date("2026-12-15T09:45:00Z"), now)).toBe(true);
  });
});
