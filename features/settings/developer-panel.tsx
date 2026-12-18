"use client";

import { TitleWithTip } from "@/components/info-tip";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { Messages } from "@/lib/i18n/messages";
import { clearServerLogs, saveDebugMode } from "./settings.actions";

// Settings → Developer: the debug mode switch and the server error log (owner request 2026-12-05).

export interface LogRow {
  id: number;
  /** "17 Dec 2026, 14:05" in the user's time zone and language. */
  time: string;
  context: string;
  message: string;
  /** A warning is something that fixes itself, such as a save waiting to retry; only errors count on Home. */
  level: "error" | "warn" | "info";
}

export function DeveloperPanel({
  debugMode,
  logs,
  t,
  common,
  errors,
}: {
  debugMode: boolean;
  logs: LogRow[];
  t: Messages["settings"]["developer"];
  common: Messages["common"];
  errors: Messages["errors"];
}) {
  const [on, setOn] = useState(debugMode);
  const [pending, startTransition] = useTransition();

  function run(action: () => ReturnType<typeof clearServerLogs>, done: string) {
    startTransition(async () => {
      const result = await action();
      toast.add(result?.ok ? { title: done, type: "success" } : { title: errors.STORAGE, type: "error" });
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
        <div className="flex flex-col gap-0.5">
          <label htmlFor="debug-mode" className="text-sm font-medium">
            {t.debug}
          </label>
          <p id="debug-mode-hint" className="text-xs text-muted-foreground">
            {t.debugHint}
          </p>
        </div>
        <Switch
          id="debug-mode"
          checked={on}
          disabled={pending}
          aria-describedby="debug-mode-hint"
          onCheckedChange={(next) => {
            setOn(next);
            run(() => saveDebugMode(next), next ? t.debugOn : t.debugOff);
          }}
        />
      </div>

      <section aria-labelledby="server-logs" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <TitleWithTip as="h2" id="server-logs" title={t.logs} tip={t.logsHint} aboutLabel={common.aboutTip.replace("{title}", t.logs)} className="text-sm font-medium" />
          {logs.length > 0 && (
            <Button variant="outline" size="sm" disabled={pending} onClick={() => run(clearServerLogs, common.deleted)}>
              {t.clearLogs}
            </Button>
          )}
        </div>
        {logs.length === 0 ? (
          <p className="rounded-xl border px-4 py-6 text-sm text-muted-foreground">{t.logsEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-xl border">
            {logs.map((log) => (
              <li key={log.id} className="flex flex-col gap-0.5 px-3 py-2 text-sm">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium">
                    {log.context}
                    {log.level === "warn" && <Badge variant="outline">{t.warning}</Badge>}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">{log.time}</span>
                </span>
                <span className="font-mono text-xs break-all text-muted-foreground">{log.message}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
