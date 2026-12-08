"use client";

import { TitleWithTip } from "@/components/info-tip";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Messages } from "@/lib/i18n/messages";
import { sendTestEmail, type TestEmailState } from "./settings.actions";
import { describedBy, Field } from "./form-parts";

// Settings → Developer: send a test email to any address (F7, owner 2026-12-05). A failure shows
// Gmail's own reason, so a wrong App Password or sender is found without reading the server log.

export function TestEmailForm({ defaultTo, t, aboutTip }: { defaultTo: string; t: Messages["settings"]["developer"]["testMail"]; aboutTip: string }) {
  const [state, action, pending] = useActionState<TestEmailState, FormData>(sendTestEmail, null);
  // kept in state: a form action resets the field, and the address should stay for a second try
  const [to, setTo] = useState(defaultTo);
  const invalid = state && !state.ok && "invalid" in state ? t.invalid : undefined;

  return (
    <section aria-labelledby="test-mail" className="flex flex-col gap-3 rounded-xl border p-4">
      <TitleWithTip as="h2" id="test-mail" title={t.title} tip={t.hint} aboutLabel={aboutTip.replace("{title}", t.title)} className="text-sm font-medium" />
      <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end" noValidate>
        <Field id="test-mail-to" label={t.to} error={invalid} className="sm:w-72">
          <Input
            id="test-mail-to"
            name="to"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            required
            {...describedBy("test-mail-to", invalid)}
          />
        </Field>
        <Button type="submit" disabled={pending} className="self-start sm:self-end">
          {pending ? t.sending : t.send}
        </Button>
      </form>
      {state?.ok && (
        <p role="status" className="text-sm text-muted-foreground">
          {t.sent.replace("{to}", state.to)}
        </p>
      )}
      {state && !state.ok && "reason" in state && (
        <p role="alert" className="text-sm wrap-break-word text-destructive">
          {t.failed.replace("{reason}", state.reason)}
        </p>
      )}
    </section>
  );
}
