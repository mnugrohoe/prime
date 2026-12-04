"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Messages } from "@/lib/i18n/messages";
import { saveEmailSender, type SettingsState } from "./settings.actions";
import { describedBy, Field, fieldErrors, FormStatus } from "./form-parts";

type T = Messages["settings"];

export interface EmailSenderValues {
  enabled: boolean;
  address: string | null;
  name: string;
}

export function EmailSenderForm({
  values,
  t,
  errors,
}: {
  values: EmailSenderValues;
  t: T;
  errors: Messages["errors"];
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveEmailSender, null);
  const fields = fieldErrors(state);
  const e = t.email;
  const addressError = fields.address ? e.addressNeeded : undefined;
  const nameError = fields.name ? errors.VALIDATION : undefined;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <div className="flex items-center justify-between gap-4 rounded-lg border px-3 py-3">
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="enabled">{e.enabled}</Label>
          <p id="enabled-hint" className="text-xs text-muted-foreground">
            {e.enabledHint}
          </p>
        </div>
        <Switch id="enabled" name="enabled" defaultChecked={values.enabled} aria-describedby="enabled-hint" />
      </div>
      <Field id="address" label={e.address} error={addressError}>
        <Input
          id="address"
          name="address"
          type="email"
          autoComplete="off"
          defaultValue={values.address ?? ""}
          className="sm:w-72"
          {...describedBy("address", addressError)}
        />
      </Field>
      <Field id="senderName" label={e.name} error={nameError}>
        <Input
          id="senderName"
          name="name"
          defaultValue={values.name}
          maxLength={60}
          required
          className="sm:w-72"
          {...describedBy("senderName", nameError)}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t.saving : t.save}
        </Button>
        <FormStatus state={state} saved={t.saved} errors={errors} />
      </div>
    </form>
  );
}
