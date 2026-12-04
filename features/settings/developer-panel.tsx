"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { Messages } from "@/lib/i18n/messages";
import { clearServerLogs, saveDebugMode } from "./settings.actions";

// Settings → Developer: the debug mode switch and the server error log (owner request 2026-12-05).

export interface LogRow {
  id: number;
  /** dd/MM/yyyy HH:mm in the user's time zone. */
  time: string;
  context: string;
  message: string;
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
          <div className="flex flex-col gap-0.5">
            <h2 id="server-logs" className="text-sm font-medium">
              {t.logs}
            </h2>
            <p className="text-xs text-muted-foreground">{t.logsHint}</p>
          </div>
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
                  <span className="font-medium">{log.context}</span>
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
