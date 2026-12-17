import { describe, expect, it } from "vitest";
import { WindowCounter, clientAddress } from "./rate-window";

describe("WindowCounter", () => {
  it("counts hits in one window and starts again after it", () => {
    const counter = new WindowCounter(60_000);
    expect(counter.hit("a", 0)).toBe(1);
    expect(counter.hit("a", 30_000)).toBe(2);
    expect(counter.peek("a", 59_999)).toBe(2);
    expect(counter.hit("a", 60_000)).toBe(1);
  });

  it("stays bounded by dropping the oldest key, not every key", () => {
    const counter = new WindowCounter(60_000, 3);
    counter.hit("old", 0);
    counter.hit("old", 1);
    for (let i = 0; i < 10; i++) counter.hit(`new${i}`, 2 + i);
    expect(counter.size).toBeLessThanOrEqual(3);
    // the oldest key goes only when every key is still in its window, never the whole map at once
    expect(counter.peek("new9", 20)).toBe(1);
  });

  it("drops windows that are over before any key still in its window", () => {
    const counter = new WindowCounter(1000, 2);
    counter.hit("stale", 0);
    counter.hit("live", 1500);
    counter.hit("live", 1600);
    counter.hit("another", 1700);
    expect(counter.peek("live", 1700)).toBe(2);
    expect(counter.peek("stale", 1700)).toBe(0);
  });

  it("forgets a key on clear", () => {
    const counter = new WindowCounter(60_000);
    counter.hit("a", 0);
    counter.clear("a");
    expect(counter.peek("a", 1)).toBe(0);
  });
});

describe("clientAddress", () => {
  it("prefers the address the platform set", () => {
    const headers = new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2", "x-real-ip": "3.3.3.3", "x-vercel-forwarded-for": "4.4.4.4" });
    expect(clientAddress(headers)).toBe("4.4.4.4");
  });
  it("falls back to x-real-ip, then the first forwarded value", () => {
    expect(clientAddress(new Headers({ "x-forwarded-for": "1.1.1.1", "x-real-ip": "3.3.3.3" }))).toBe("3.3.3.3");
    expect(clientAddress(new Headers({ "x-forwarded-for": " 1.1.1.1 , 2.2.2.2" }))).toBe("1.1.1.1");
    expect(clientAddress(new Headers())).toBe("unknown");
  });
});
