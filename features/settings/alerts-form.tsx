"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { Messages } from "@/lib/i18n/messages";
import { saveAlerts, saveAlertSwitch, type SettingsState } from "./settings.actions";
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
  const [on, setOn] = useState(() => Object.fromEntries(toggles.map((key) => [key, values[key]])));
  const [saving, start] = useTransition();
  // a flip is saved at once and turned back if it could not be
  const flip = (key: (typeof toggles)[number], next: boolean) => {
    setOn((now) => ({ ...now, [key]: next }));
    start(async () => {
      const result = await saveAlertSwitch(key, next).catch(() => null);
      if (result?.ok) return void toast.add({ title: t.saved, type: "success" });
      setOn((now) => ({ ...now, [key]: !next }));
      toast.add({ title: result?.error.code === "VALIDATION" ? a.emailNeeded : errors.STORAGE, type: "error" });
    });
  };
  const emailError = fields.email ? (fields.email[0] === "taken" ? a.emailTaken : a.emailNeeded) : undefined;
  // a new address asks for the current password (it receives password resets)
  const [email, setEmail] = useState(values.email ?? "");
  const emailChanged = email.trim().toLowerCase() !== (values.email ?? "").trim().toLowerCase();
  const passwordError = fields.password
    ? fields.password[0] === "wrong"
      ? a.passwordWrong
      : fields.password[0] === "locked"
        ? a.passwordLocked
        : a.passwordNeeded
    : undefined;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {/* Save is for the address; the switches go along as they stand */}
      {toggles.map((key) => on[key] && <input key={key} type="hidden" name={key} value="on" />)}
      <Field id="email" label={a.email} hint={a.emailHint} error={emailError}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="sm:w-72"
          {...describedBy("email", emailError, a.emailHint)}
        />
      </Field>
      {(emailChanged || passwordError) && (
        <Field id="email-password" label={a.currentPassword} hint={a.currentPasswordHint} error={passwordError}>
          <Input
            id="email-password"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={200}
            className="sm:w-72"
            {...describedBy("email-password", passwordError, a.currentPasswordHint)}
          />
        </Field>
      )}

      <ul className="flex flex-col divide-y rounded-lg border">
        {toggles.map((key) => (
          <li key={key} className="flex items-center justify-between gap-4 px-3 py-3">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor={key}>{a[key]}</Label>
              <p id={`${key}-hint`} className="text-xs text-muted-foreground">
                {a[`${key}Hint`]}
              </p>
            </div>
            <Switch id={key} checked={on[key]} disabled={saving} onCheckedChange={(next) => flip(key, next)} aria-describedby={`${key}-hint`} />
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
