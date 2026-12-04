"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Messages } from "@/lib/i18n/messages";
import { changePassword, signOutOtherDevices, type SettingsState } from "./settings.actions";
import { describedBy, Field, fieldErrors, FormStatus } from "./form-parts";
import { PASSWORD_MIN } from "./settings.rules";

type T = Messages["settings"];

export function SecurityForm({ t, errors }: { t: T; errors: Messages["errors"] }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(changePassword, null);
  const [outState, outAction, outPending] = useActionState<SettingsState>(signOutOtherDevices, null);
  const fields = fieldErrors(state);
  const s = t.security;
  const currentError = fields.current ? s.wrongCurrent : undefined;
  const nextError = fields.next ? s.tooShort : undefined;
  const confirmError = fields.confirm ? s.mismatch : undefined;

  return (
    <div className="flex flex-col gap-6">
      {/* a fresh form after a successful change, so the password fields are empty again */}
      <form key={state?.ok ? "done" : "open"} action={action} className="flex flex-col gap-4" noValidate>
        <Field id="current" label={s.current} error={currentError}>
          <Input
            id="current"
            name="current"
            type="password"
            autoComplete="current-password"
            required
            className="sm:w-72"
            {...describedBy("current", currentError)}
          />
        </Field>
        <Field id="next" label={s.next} hint={s.nextHint} error={nextError}>
          <Input
            id="next"
            name="next"
            type="password"
            autoComplete="new-password"
            minLength={PASSWORD_MIN}
            required
            className="sm:w-72"
            {...describedBy("next", nextError, s.nextHint)}
          />
        </Field>
        <Field id="confirm" label={s.confirm} error={confirmError}>
          <Input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
            className="sm:w-72"
            {...describedBy("confirm", confirmError)}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? s.changing : s.change}
          </Button>
          <FormStatus state={state} saved={s.changed} errors={errors} />
        </div>
      </form>

      <form action={outAction} className="flex flex-col gap-3 border-t pt-4">
        <p className="text-sm text-muted-foreground">{s.otherDevices}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="outline" disabled={outPending}>
            {outPending ? s.signingOut : s.signOutOthers}
          </Button>
          <FormStatus state={outState} saved={s.signedOut} errors={errors} />
        </div>
      </form>
    </div>
  );
}
