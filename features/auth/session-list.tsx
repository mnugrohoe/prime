"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import type { Messages } from "@/lib/i18n/messages";

// The devices signed in to one login, each with where it comes from and a way to sign it out. Used by
// Settings → Security (your own) and Members (an Admin, anyone's).

export interface SessionView {
  id: string;
  device: string | null;
  place: string | null;
  ip: string | null;
  lastSeen: string;
  signedIn: string;
  /** The device reading the list: it signs out with Log out, not from here. */
  current: boolean;
}

export function SessionList({
  sessions,
  revoke,
  t,
}: {
  sessions: SessionView[];
  revoke: (sessionId: string) => Promise<ActionResult<null>>;
  t: Messages["settings"]["security"]["sessions"];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{t.title.replace("{count}", String(sessions.length))}</h3>
      {sessions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.none}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {sessions.map((session) => {
            const device = session.device ?? t.unknownDevice;
            return (
              <li key={session.id} className="flex items-center justify-between gap-3 px-3 py-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {device}
                    {session.current && <Badge variant="secondary">{t.thisDevice}</Badge>}
                  </p>
                  <p className="text-xs wrap-break-word text-muted-foreground">
                    {session.place ?? t.unknownPlace}
                    {session.ip && ` · IP ${session.ip}`}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {t.lastSeen.replace("{time}", session.lastSeen)} · {t.signedIn.replace("{time}", session.signedIn)}
                  </p>
                </div>
                {!session.current && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        const result = await revoke(session.id).catch(() => null);
                        if (!result?.ok) toast.add({ title: t.failed, type: "error" });
                        router.refresh();
                      })
                    }
                  >
                    {t.signOut}
                    <span className="sr-only"> {device}</span>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
