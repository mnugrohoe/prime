"use client";

import { useState } from "react";
import { PlusIcon, WrenchIcon } from "lucide-react";
import { FormSheetContent } from "@/components/device";
import { SenText } from "@/components/money";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { dueText } from "./maintenance.due-text";
import { odometers, type RuleStanding } from "./maintenance.overview";
import type { MaintenanceLog, MaintenanceRule } from "./maintenance.queries";
import { RuleForm, LogForm } from "./maintenance-forms";
import { useDayLocale, useDayText } from "@/components/day-text";

export interface MaintenanceText {
  t: Messages["maintenance"];
  common: Messages["common"];
  errors: Messages["errors"];
}

interface AssetChoice {
  appId: string;
  name: string;
  vehicle: boolean;
  active: boolean;
}

interface VendorChoice {
  appId: string;
  name: string;
  active: boolean;
}

interface AccountChoice {
  appId: string;
  name: string;
  currency: string;
  active: boolean;
}

export interface Lists {
  assets: AssetChoice[];
  vendors: VendorChoice[];
  accounts: AccountChoice[];
}

type Editing = { kind: "rule"; rule: MaintenanceRule | null } | { kind: "log"; log: MaintenanceLog | null; assetAppId?: string; ruleAppId?: string };

export function MaintenancePanel({
  standings,
  logs,
  fills,
  open,
  format,
  locale,
  text,
  ...lists
}: Lists & {
  standings: RuleStanding[];
  logs: MaintenanceLog[];
  /** Fuel entries' odometer readings. */
  fills: { assetAppId: string; odometerKm: number }[];
  /** What the address asks to open. */
  open: { log: string | null; asset: string | null; rule: string | null };
  format: NumberFormat;
  locale: string;
  text: MaintenanceText;
}) {
  const writeDay = useDayText();
  const dayLocale = useDayLocale();
  const { t, common } = text;
  const [editing, setEditing] = useState<Editing | null>(() => {
    const log = logs.find((l) => l.appId === open.log);
    if (log) return { kind: "log", log };
    return open.asset ? { kind: "log", log: null, assetAppId: open.asset, ruleAppId: open.rule ?? undefined } : null;
  });
  const assetName = new Map(lists.assets.map((a) => [a.appId, a.name]));
  const ruleName = new Map(standings.map((s) => [s.rule.appId, s.rule.name]));
  const none = lists.assets.length === 0;
  const km = odometers([...logs, ...fills]);
  const row = "flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring";

  if (none) return <EmptyState icon={<WrenchIcon />} caption={t.noAssets} />;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="rules" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="rules" className="text-sm font-medium">{t.rules}</h2>
          <Button variant="outline" onClick={() => setEditing({ kind: "rule", rule: null })}>
            <PlusIcon /> {t.addRule}
          </Button>
        </div>
        {standings.length === 0 ? (
          <EmptyState icon={<WrenchIcon />} caption={t.noRules} />
        ) : (
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
            {standings.map((standing) => (
              <li key={standing.rule.appId}>
                <button type="button" onClick={() => setEditing({ kind: "rule", rule: standing.rule })} className={row}>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-sm">{`${assetName.get(standing.rule.assetAppId) ?? "?"} · ${standing.rule.name}`}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{dueText(standing, t, dayLocale)}</span>
                  </span>
                  {!standing.rule.active ? (
                    <Badge variant="secondary">{common.inactive}</Badge>
                  ) : (
                    (standing.due.state === "overdue" || standing.due.state === "soon") && (
                      <Badge variant={standing.due.state === "overdue" ? "destructive" : "secondary"}>{t.states[standing.due.state]}</Badge>
                    )
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="services" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="services" className="text-sm font-medium">{t.services}</h2>
          <Button onClick={() => setEditing({ kind: "log", log: null })}>
            <PlusIcon /> {t.addLog}
          </Button>
        </div>
        {logs.length === 0 ? (
          <EmptyState icon={<WrenchIcon />} caption={t.noLogs} />
        ) : (
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
            {logs.map((log) => (
              <li key={log.appId}>
                <button type="button" onClick={() => setEditing({ kind: "log", log })} className={row}>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-sm">
                      {[assetName.get(log.assetAppId) ?? "?", log.ruleAppId ? ruleName.get(log.ruleAppId) : log.notes].filter(Boolean).join(" · ")}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {[writeDay(log.date), log.odometerKm !== null && `${log.odometerKm} km`].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {log.costIdr !== null && (
                    <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                      <SenText format={format}>{formatMoney(log.costIdr, "IDR", format)}</SenText>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sheet open={editing !== null} onOpenChange={(value) => !value && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing?.kind === "rule" && <RuleForm key={editing.rule?.appId ?? "new"} rule={editing.rule} {...lists} format={format} text={text} onDone={() => setEditing(null)} />}
          {editing?.kind === "log" && (
            <LogForm
              key={editing.log?.appId ?? "new"}
              log={editing.log}
              preset={{ assetAppId: editing.assetAppId, ruleAppId: editing.ruleAppId }}
              rules={standings.map((s) => s.rule)}
              lastKm={km}
              {...lists}
              format={format}
              locale={locale}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}
