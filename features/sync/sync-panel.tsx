"use client";

import { TitleWithTip } from "@/components/info-tip";
import { useState, useTransition } from "react";
import { RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import type { Messages } from "@/lib/i18n/messages";
import { syncNow } from "./sync.actions";
import type { SyncStatus } from "./sync.job";

// Settings → Spreadsheets: where the data lives, how the last sync went, what still waits for the
// spreadsheets, and Sync now (docs/02-DESIGN.md §3.4).

const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [k, v]) => out.replace(`{${k}}`, String(v)), text);

export function SyncPanel({
  status,
  locale,
  t,
  errors,
  aboutTip,
}: {
  status: SyncStatus;
  /** "About {title}", from the common messages. */
  aboutTip: string;
  /** Intl locale, for the time of the last run. */
  locale: string;
  t: Messages["settings"]["sync"];
  errors: Record<string, string>;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult<null> | null>(null);
  const run = status.lastRun;
  const tabs = run?.tabs ?? [];
  const sum = (key: "pulled" | "dropsSkipped") => tabs.reduce((n, tab) => n + ("pulled" in tab ? tab[key] : 0), 0);
  const conflicts = tabs.reduce((n, tab) => n + ("conflicts" in tab ? tab.conflicts.length : 0), 0);
  const when = run ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(run.at)) : null;

  return (
    <section aria-labelledby="sync-title" className="flex flex-col gap-3 rounded-xl border p-4">
      <TitleWithTip
        as="h2"
        id="sync-title"
        title={t.title}
        tip={
          <>
            <p>{status.master === "supabase" ? t.masterSupabase : t.masterSheets}</p>
            <p>{t.nowHint}</p>
          </>
        }
        aboutLabel={aboutTip.replace("{title}", t.title)}
        className="font-heading text-base font-semibold"
      />
      <ul className="flex flex-col gap-1 text-sm">
        <li>{run && when ? fill(run.kind === "import" ? t.lastImport : t.lastRun, { time: when }) : t.never}</li>
        {status.master === "supabase" && <li>{status.waiting > 0 ? fill(t.waiting, { count: status.waiting }) : t.upToDate}</li>}
        {run && sum("pulled") > 0 && <li>{fill(t.handEdits, { count: sum("pulled") })}</li>}
        {conflicts > 0 && <li>{fill(t.conflicts, { count: conflicts })}</li>}
        {run && sum("dropsSkipped") > 0 && <li className="text-destructive">{fill(t.dropsSkipped, { count: sum("dropsSkipped") })}</li>}
        {run && run.failed.length > 0 && (
          <li className="text-destructive">{fill(t.failedTabs, { tabs: [...new Set(run.failed.map((f) => f.tab))].join(", ") })}</li>
        )}
        {status.waiting > 0 && status.lastError && <li className="break-all text-destructive">{fill(t.lastError, { error: status.lastError })}</li>}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setResult(null);
              setResult(await syncNow());
            })
          }
        >
          <RefreshCwIcon className={pending ? "animate-spin motion-reduce:animate-none" : undefined} aria-hidden />
          {pending ? t.running : t.now}
        </Button>
        <p role="status" aria-live="polite" className="text-sm">
          {result?.ok && <span className="text-muted-foreground">{t.done}</span>}
          {result && !result.ok && <span className="text-destructive">{errors[result.error.code] ?? errors.STORAGE}</span>}
        </p>
      </div>
    </section>
  );
}
