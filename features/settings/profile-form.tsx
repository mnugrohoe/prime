"use client";

import { useActionState, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { locales } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { saveProfile, type SettingsState } from "./settings.actions";
import { describedBy, Field, fieldErrors, FormStatus } from "./form-parts";

type T = Messages["settings"];

export interface ProfileValues {
  displayName: string;
  timezone: string;
  locale: string;
  numberFormat: "id" | "en";
}

const numberFormats = ["id", "en"] as const;

export function ProfileForm({
  values,
  timeZones,
  t,
  errors,
}: {
  values: ProfileValues;
  timeZones: string[];
  t: T;
  errors: Messages["errors"];
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveProfile, null);
  const [timezone, setTimezone] = useState(values.timezone);
  const fields = fieldErrors(state);
  // a picked choice saves at once, after the field holds it; the name has the button (owner 2026-12-17)
  const form = useRef<HTMLFormElement>(null);
  const saveNow = () => setTimeout(() => form.current?.requestSubmit(), 0);
  const p = t.profile;
  const zones = timeZones.includes(timezone) ? timeZones : [timezone, ...timeZones];
  const nameError = fields.displayName ? errors.VALIDATION : undefined;

  return (
    <form ref={form} action={action} className="flex flex-col gap-4" noValidate>
      <Field id="displayName" label={p.displayName} error={nameError}>
        <Input
          id="displayName"
          name="displayName"
          defaultValue={values.displayName}
          autoComplete="name"
          maxLength={60}
          required
          className="sm:w-72"
          {...describedBy("displayName", nameError)}
        />
      </Field>

      <Field id="timezone" label={p.timezone}>
        {/* the device's zone is a small action under the field, not a second button beside it (owner 2026-12-09) */}
        <div className="flex flex-col items-start gap-1">
          <Select
            name="timezone"
            value={timezone}
            onValueChange={(value) => {
              if (typeof value === "string") setTimezone(value);
              saveNow();
            }}
            items={zones.map((zone) => ({ value: zone, label: zone.replaceAll("_", " ") }))}
          >
            <SelectTrigger id="timezone" className="w-full sm:w-72">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {zones.map((zone) => (
                <SelectItem key={zone} value={zone}>
                  {zone.replaceAll("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto px-0 py-1 text-xs"
            onClick={() => {
              setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
              saveNow();
            }}
          >
            {p.useDevice}
          </Button>
        </div>
      </Field>

      <Field id="locale" label={p.language} hint={p.languageHint}>
        <Select
          name="locale"
          defaultValue={values.locale}
          onValueChange={saveNow}
          items={locales.map((locale) => ({ value: locale, label: p.languages[locale] }))}
        >
          <SelectTrigger id="locale" className="w-full sm:w-72" aria-describedby="locale-hint">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {locales.map((locale) => (
              <SelectItem key={locale} value={locale}>
                {p.languages[locale]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field id="numberFormat" label={p.numberFormat} hint={p.numberFormatHint}>
        <Select
          name="numberFormat"
          defaultValue={values.numberFormat}
          onValueChange={saveNow}
          items={numberFormats.map((format) => ({ value: format, label: p.numberFormats[format] }))}
        >
          <SelectTrigger id="numberFormat" className="w-full sm:w-72" aria-describedby="numberFormat-hint">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {numberFormats.map((format) => (
              <SelectItem key={format} value={format}>
                <span className="flex flex-col">
                  <span className="tabular-nums">{p.numberFormats[format]}</span>
                  <span className="text-xs text-muted-foreground">{p.numberFormatCaptions[format]}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
