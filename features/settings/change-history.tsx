import { TitleWithTip } from "@/components/info-tip";
import { Badge } from "@/components/ui/badge";
import type { ChangeEntry } from "@/lib/change-log";
import type { Messages } from "@/lib/i18n/messages";

// Settings → Developer: the latest changes to the household's data (owner, 2026-12-14): when, which row,
// who and from where, and each changed field from old to new.

type HistoryText = Messages["settings"]["developer"]["history"];

export function ChangeHistory({ changes, t, aboutTip, time }: { changes: ChangeEntry[] | null; t: HistoryText; aboutTip: string; time: (at: Date) => string }) {
  return (
    <section aria-labelledby="change-history" className="flex flex-col gap-2">
      <TitleWithTip as="h2" id="change-history" title={t.title} tip={t.hint} aboutLabel={aboutTip.replace("{title}", t.title)} className="text-sm font-medium" />
      {!changes?.length ? (
        <p className="rounded-xl border px-4 py-6 text-sm text-muted-foreground">{changes ? t.empty : t.unavailable}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {changes.map((change) => (
            <li key={change.id} className="flex flex-col gap-1 px-3 py-2 text-sm">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium">
                  {change.tab}
                  <Badge variant={change.op === "delete" ? "destructive" : "outline"}>{t.ops[change.op]}</Badge>
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">{time(change.at)}</span>
              </span>
              <span className="text-xs text-muted-foreground">{[t.sources[change.source], change.who].filter(Boolean).join(" · ")}</span>
              <dl className="flex flex-col font-mono text-xs break-all text-muted-foreground">
                {change.fields.map((f) => (
                  <div key={f.field} className="flex flex-wrap gap-x-1">
                    <dt>{f.field}:</dt>
                    <dd>
                      {change.op === "update" ? `${f.from ?? "∅"} → ` : ""}
                      <span className="text-foreground">{(change.op === "delete" ? f.from : f.to) ?? "∅"}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
