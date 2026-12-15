"use client";

import { useState, useTransition } from "react";
import { TitleWithTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/i18n/messages";
import { sendTestPush } from "./push.actions";

// Settings → Developer: a test push to your own devices (R2.5).

export function TestPush({ t, aboutTip }: { t: Messages["settings"]["developer"]["testPush"]; aboutTip: string }) {
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [pending, start] = useTransition();
  const run = (sample: "plain" | "unlock") =>
    start(async () => {
      const result = await sendTestPush(sample).catch(() => null);
      if (!result?.ok) return setMessage({ text: t.failed, bad: true });
      const { sent, failed } = result.data;
      if (sent + failed === 0) return setMessage({ text: t.none, bad: true });
      setMessage({ text: t.sent.replace("{sent}", String(sent)).replace("{failed}", String(failed)), bad: sent === 0 });
    });
  return (
    <section aria-labelledby="test-push" className="flex flex-col items-start gap-3 rounded-xl border p-4">
      <TitleWithTip as="h2" id="test-push" title={t.title} tip={t.hint} aboutLabel={aboutTip.replace("{title}", t.title)} className="text-sm font-medium" />
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} onClick={() => run("plain")}>
          {pending ? t.sending : t.send}
        </Button>
        <Button variant="outline" disabled={pending} onClick={() => run("unlock")}>
          {t.sendUnlock}
        </Button>
      </div>
      {message && (
        <p role={message.bad ? "alert" : "status"} className={message.bad ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {message.text}
        </p>
      )}
    </section>
  );
}
