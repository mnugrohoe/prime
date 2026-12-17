"use client";

import { TitleWithTip } from "@/components/info-tip";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/i18n/messages";
import { checkAiConnection, type AiCheckState } from "./settings.actions";

// Settings → Developer: asks the AI providers once, to see whether their keys work from this deployment.

const NAMES = { gemini: "Gemini", gateway: "Vercel AI Gateway" } as const;

export function AiCheckForm({ t, aboutTip }: { t: Messages["settings"]["developer"]["testAi"]; aboutTip: string }) {
  const [state, action, pending] = useActionState<AiCheckState>(checkAiConnection, null);

  return (
    <section aria-labelledby="test-ai" className="flex flex-col gap-3 rounded-xl border p-4">
      <TitleWithTip as="h2" id="test-ai" title={t.title} tip={t.hint} aboutLabel={aboutTip.replace("{title}", t.title)} className="text-sm font-medium" />
      <form action={action}>
        <Button type="submit" disabled={pending}>
          {pending ? t.running : t.run}
        </Button>
      </form>
      {state && (
        <ul role="status" className="flex flex-col divide-y text-sm">
          {state.map((check) => (
            <li key={check.provider} className="flex flex-col py-2">
              <span className="font-medium">{NAMES[check.provider]}</span>
              <span className={check.status === "failed" ? "wrap-break-word text-destructive" : "wrap-break-word text-muted-foreground"}>
                {t[check.status]
                  .replace("{model}", check.model)
                  .replace("{key}", check.key)
                  .replace("{ms}", String(check.ms))
                  .replace("{reason}", check.detail)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
