import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ rows: [] as unknown[], send: vi.fn(), remove: vi.fn(), log: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("web-push", () => ({
  sendNotification: mock.send,
  WebPushError: class extends Error {
    constructor(public statusCode: number) {
      super("push");
    }
  },
}));
vi.mock("./env", () => ({ serverEnv: () => ({ VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_KEY: "priv" }) }));
vi.mock("./app-log", () => ({ recordLog: vi.fn() }));
vi.mock("./prisma", () => ({
  prisma: () => ({ push_subscriptions: { findMany: async () => mock.rows, deleteMany: mock.remove }, notification_log: { create: mock.log } }),
}));

import { WebPushError } from "web-push";
import { sendPush } from "./push";

const row = (id: string, locale: string) => ({ id, user_id: "u", endpoint: `https://fcm.googleapis.com/${id}`, p256dh: "a", auth: "b", users: { locale } });
const notice = (locale: string) => ({ title: "Prime", body: locale, url: "/notifications" });

describe("sendPush", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mock.rows = [row("a", "en"), row("b", "id")];
  });

  it("sends each device its member's language and logs it", async () => {
    mock.send.mockResolvedValue({});
    expect(await sendPush(["u"], notice, "TEST")).toEqual({ sent: 2, failed: 0 });
    expect(mock.send.mock.calls.map((c) => JSON.parse(c[1]).body)).toEqual(["en", "id"]);
    expect(mock.send.mock.calls[0]![2]).toMatchObject({ timeout: 10_000 });
    expect(mock.log).toHaveBeenCalledTimes(2);
  });

  it("removes a subscription that is gone, keeps one that only failed, and never logs the endpoint", async () => {
    // the mock takes the status alone
    const Failure = WebPushError as unknown as new (status: number) => Error;
    mock.send.mockRejectedValueOnce(new Failure(410)).mockRejectedValueOnce(new Failure(500));
    expect(await sendPush(["u"], notice, "UNLOCK")).toEqual({ sent: 0, failed: 2 });
    expect(mock.remove).toHaveBeenCalledExactlyOnceWith({ where: { id: "a" } });
    expect(mock.log.mock.calls.map((c) => c[0].data.error).sort()).toEqual(["status 410", "status 500"]);
  });

  it("does nothing without a member", async () => {
    expect(await sendPush([], notice, "TEST")).toEqual({ sent: 0, failed: 0 });
    expect(mock.send).not.toHaveBeenCalled();
  });
});
