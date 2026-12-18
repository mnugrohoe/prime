import { describe, expect, it } from "vitest";
import { activeTab } from "@/components/tabbar/tab.rules";
import { moreNavigations, visibleNavigations } from "./navigation-items";

const shape = (groups: ReturnType<typeof moreNavigations>) => groups.map((group) => [group.key, group.items.map((item) => item.key)]);

describe("visibleNavigations (sidebar, redesign stage 3)", () => {
  it("groups by task: Reports sits with Money, Experimental only for Developers", () => {
    expect(shape(visibleNavigations("MEMBER", "/dashboard"))).toEqual([
      ["overview", ["dashboard", "chat", "notifications"]],
      ["finance", ["transactions", "accounts", "budget", "recurring", "debts", "reports"]],
      ["assets", ["assets", "fuel", "maintenance", "vendors"]],
      ["home", ["todo", "importantDates", "calendar"]],
      ["setup", ["categories", "analyticsAccounts"]],
    ]);
    expect(visibleNavigations("DEVELOPER", "/dashboard").at(-1)?.items.map((item) => item.key)).toEqual(["progress", "designSystem", "designDraft", "chatReview"]);
  });

  it("closes the Settings App group with Developer, no group of one", () => {
    const groups = visibleNavigations("DEVELOPER", "/settings/profile");
    expect(groups.map((group) => group.key)).toEqual(["back", "settings", "household", "app"]);
    expect(groups.at(-1)?.items.map((item) => item.key)).toEqual(["guide", "about", "developer"]);
  });
});

describe("moreNavigations (the phone's Menu)", () => {
  it("has no group of one: Notifications leads without a heading, Setup joins Money", () => {
    const groups = moreNavigations("MEMBER");
    expect(shape(groups).slice(0, 4)).toEqual([
      ["overview", ["notifications"]],
      ["finance", ["reports", "categories", "analyticsAccounts"]],
      ["assets", ["assets", "fuel", "maintenance", "vendors"]],
      ["home", ["todo", "importantDates", "calendar"]],
    ]);
    expect(groups[0].hiddenLabel).toBe(true);
    expect(groups.every((group) => group.items.length > 1 || group.hiddenLabel)).toBe(true);
  });

  it("leaves the computer-only draft out and adds Chat review for Developers", () => {
    const experimental = moreNavigations("DEVELOPER").find((group) => group.key === "experimental");
    expect(experimental?.items.map((item) => item.key)).toEqual(["progress", "designSystem", "chatReview"]);
  });

  it("keeps Chat review on the Chat tab", () => {
    expect(activeTab("/chat/review")).toBe("chat");
    expect(activeTab("/reports")).toBe("more");
  });
});
