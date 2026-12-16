import { toIsoDay } from "@/lib/dates";
import type { RuleStanding } from "./maintenance.overview";

// The services that need a look, for Home, Notifications and the reminder rows (R3.4). Pure.

export interface ServiceDue {
  ruleAppId: string;
  /** "Asset: rule". */
  name: string;
  /** The due date; null when only the odometer says so. */
  due: string | null;
  days: number | null;
  overdue: boolean;
}

/** Active rules of assets in use that are overdue or due soon. */
export function serviceDues(standings: RuleStanding[], assets: { appId: string; name: string; status: string }[]): ServiceDue[] {
  const inUse = new Map(assets.filter((a) => a.status === "ACTIVE").map((a) => [a.appId, a.name]));
  return standings.flatMap(({ rule, next, due }) => {
    const asset = inUse.get(rule.assetAppId);
    if (!rule.active || asset === undefined || (due.state !== "overdue" && due.state !== "soon")) return [];
    return [{ ruleAppId: rule.appId, name: `${asset}: ${rule.name}`, due: next.date ? toIsoDay(next.date) : null, days: due.days, overdue: due.state === "overdue" }];
  });
}
