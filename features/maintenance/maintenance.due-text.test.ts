import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import { dueText } from "./maintenance.due-text";
import { bySoonest } from "./maintenance.overview";

const t = en.maintenance;
const due = (days: number | null, km: number | null) => ({ due: { days, km }, next: { date: null } }) as unknown as Parameters<typeof dueText>[0];

describe("dueText", () => {
  it("says both measures while neither is past", () => expect(dueText(due(12, 640), t, "en-GB")).toBe("in 12 days · 640 km left"));
  it("says only the measure that is past: a service is due at whichever comes first", () => {
    expect(dueText(due(24, -5720), t, "en-GB")).toBe("5,720 km past");
    expect(dueText(due(-3, 900), t, "en-GB")).toBe("3 days past");
    expect(dueText(due(-3, -10), t, "en-GB")).toBe("3 days past · 10 km past");
  });
  it("groups thousands in the reader's language", () => expect(dueText(due(null, -5720), t, "id-ID")).toBe("5.720 km past"));
  it("has a line for a rule never serviced", () => expect(dueText(due(null, null), t, "en-GB")).toBe(t.noService));
});

describe("bySoonest", () => {
  it("puts the fewest days first, then the fewest km, and rules with neither last", () => {
    const rows = [due(null, null), due(40, 100), due(5, 9000), due(40, 50), due(null, 200)];
    expect(rows.sort(bySoonest).map((r) => [r.due.days, r.due.km])).toEqual([[5, 9000], [40, 50], [40, 100], [null, 200], [null, null]]);
  });
});
