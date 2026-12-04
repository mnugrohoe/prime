"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Messages } from "@/lib/i18n/messages";
import { saveAlerts, type SettingsState } from "./settings.actions";
import { describedBy, Field, fieldErrors, FormStatus } from "./form-parts";

type T = Messages["settings"];

export interface AlertValues {
  email: string | null;
  receiveEmail: boolean;
  receivePush: boolean;
  instantPush: boolean;
  todoPush: boolean;
}

const toggles = ["receivePush", "instantPush", "todoPush", "receiveEmail"] as const;

export function AlertsForm({ values, t, errors }: { values: AlertValues; t: T; errors: Messages["errors"] }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveAlerts, null);
  const fields = fieldErrors(state);
  const a = t.alerts;
  const emailError = fields.email ? (fields.email[0] === "taken" ? a.emailTaken : a.emailNeeded) : undefined;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field id="email" label={a.email} hint={a.emailHint} error={emailError}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={values.email ?? ""}
          className="sm:w-72"
          {...describedBy("email", emailError, a.emailHint)}
        />
      </Field>

      <ul className="flex flex-col divide-y rounded-lg border">
        {toggles.map((key) => (
          <li key={key} className="flex items-center justify-between gap-4 px-3 py-3">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor={key}>{a[key]}</Label>
              <p id={`${key}-hint`} className="text-xs text-muted-foreground">
                {a[`${key}Hint`]}
              </p>
            </div>
            <Switch id={key} name={key} defaultChecked={values[key]} aria-describedby={`${key}-hint`} />
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t.saving : t.save}
        </Button>
        <FormStatus state={state} saved={t.saved} errors={errors} />
      </div>
    </form>
  );
}
