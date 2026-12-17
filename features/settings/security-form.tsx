"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/i18n/messages";
import { changePassword, signOutOtherDevices, type SettingsState } from "./settings.actions";
import { describedBy, Field, fieldErrors, FormStatus } from "./form-parts";
import { PASSWORD_MIN } from "./settings.rules";
import { PasswordInput } from "@/components/password-input";

type T = Messages["settings"];

export function SecurityForm({
  t,
  errors,
  toggle,
}: {
  t: T;
  errors: Messages["errors"];
  toggle: Pick<Messages["common"], "showPassword" | "hidePassword">;
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(changePassword, null);
  const fields = fieldErrors(state);
  const s = t.security;
  const currentError = fields.current ? (fields.current[0] === "locked" ? s.lockedCurrent : s.wrongCurrent) : undefined;
  const nextError = fields.next ? s.tooShort : undefined;
  const confirmError = fields.confirm ? s.mismatch : undefined;

  return (
    <div className="flex flex-col gap-6">
      {/* a fresh form after a successful change, so the password fields are empty again */}
      <form key={state?.ok ? "done" : "open"} action={action} className="flex flex-col gap-4" noValidate>
        <Field id="current" label={s.current} error={currentError}>
          <PasswordInput
            id="current"
            name="current"
            showLabel={toggle.showPassword}
            hideLabel={toggle.hidePassword}
            autoComplete="current-password"
            required
            className="sm:w-72"
            {...describedBy("current", currentError)}
          />
        </Field>
        <Field id="next" label={s.next} hint={s.nextHint} error={nextError}>
          <PasswordInput
            id="next"
            name="next"
            showLabel={toggle.showPassword}
            hideLabel={toggle.hidePassword}
            autoComplete="new-password"
            minLength={PASSWORD_MIN}
            required
            className="sm:w-72"
            {...describedBy("next", nextError, s.nextHint)}
          />
        </Field>
        <Field id="confirm" label={s.confirm} error={confirmError}>
          <PasswordInput
            id="confirm"
            name="confirm"
            showLabel={toggle.showPassword}
            hideLabel={toggle.hidePassword}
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
    </div>
  );
}

/** Signs every other device out; it sits under the device list it empties. */
export function SignOutOthers({ t, errors }: { t: T; errors: Messages["errors"] }) {
  const [state, action, pending] = useActionState<SettingsState>(signOutOtherDevices, null);
  const s = t.security;
  return (
    <form action={action} className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{s.otherDevices}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? s.signingOut : s.signOutOthers}
        </Button>
        <FormStatus state={state} saved={s.signedOut} errors={errors} />
      </div>
    </form>
  );
}
