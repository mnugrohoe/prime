import { dueState, nextDue, type Due, type NextDue } from "./maintenance.rules";
import type { MaintenanceLog, MaintenanceRule } from "./maintenance.queries";

// Where each rule stands, for the Maintenance and Tasks pages. Pure.

export interface RuleStanding {
  rule: MaintenanceRule;
  next: NextDue;
  due: Due;
}

type Reading = Pick<MaintenanceLog, "assetAppId" | "odometerKm">;

/** The highest odometer read for each asset. */
export function odometers(logs: Reading[]): Map<string, number> {
  const highest = new Map<string, number>();
  for (const log of logs) if (log.odometerKm !== null && log.odometerKm > (highest.get(log.assetAppId) ?? -1)) highest.set(log.assetAppId, log.odometerKm);
  return highest;
}

/** `logs` newest first; `fills` are the fuel entries, whose odometer readings count too. */
/** Soonest first: by days left, then km left; a rule with neither goes last (docs/23-REDESIGN.md §2.5). */
export function bySoonest(a: Pick<RuleStanding, "due">, b: Pick<RuleStanding, "due">): number {
  const key = (s: Pick<RuleStanding, "due">) => [s.due.days ?? Number.POSITIVE_INFINITY, s.due.km ?? Number.POSITIVE_INFINITY] as const;
  const [ad, ak] = key(a);
  const [bd, bk] = key(b);
  return ad !== bd ? (ad < bd ? -1 : 1) : ak === bk ? 0 : ak < bk ? -1 : 1;
}

export function standings(rules: MaintenanceRule[], logs: MaintenanceLog[], today: Date, fills: Reading[] = []): RuleStanding[] {
  const km = odometers([...logs, ...fills]);
  return rules.map((rule) => {
    const last = logs.find((log) => log.ruleAppId === rule.appId) ?? null;
    const next = nextDue(rule, last);
    return { rule, next, due: dueState(next, today, km.get(rule.assetAppId) ?? null) };
  });
}
