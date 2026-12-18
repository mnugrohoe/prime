import { describe, expect, it } from "vitest";
import { activeTab, backFor } from "./tab.rules";

describe("phone tabs", () => {
  it("marks a tab for every page", () => {
    expect(activeTab("/budget")).toBe("money");
    expect(activeTab("/debts")).toBe("money");
    expect(activeTab("/todo")).toBe("more");
    expect(activeTab("/settings/security")).toBe("more");
    expect(activeTab("/notifications")).toBe("dashboard");
    expect(activeTab("/accounts/abc/reconcile")).toBe("money");
    expect(activeTab("/chat")).toBe("chat");
    expect(activeTab("/chat/review")).toBe("chat");
    expect(activeTab("/budgets-old")).toBeNull();
  });
  it("gives the Profile pages and Notifications a way back", () => {
    expect(backFor("/todo")).toBe("more");
    expect(backFor("/notifications")).toBe("home");
    // these draw their own
    expect(backFor("/settings/security")).toBeNull();
    expect(backFor("/accounts/abc")).toBeNull();
    expect(backFor("/transactions")).toBeNull();
    // Money pages are tab roots: their row of tabs is the way around
    expect(backFor("/recurring")).toBeNull();
  });
});
