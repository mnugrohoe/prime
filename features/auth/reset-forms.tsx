"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { requestPasswordReset, resetPassword, type ForgotState, type ResetState } from "./reset.actions";

type ResetText = Messages["auth"]["reset"];

function BackToLogin({ locale, t }: { locale: Locale; t: ResetText }) {
  return (
    <Link
      href={localizePath(locale, "/login")}
      className="self-center rounded-md px-2 py-2.5 text-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      {t.backToLogin}
    </Link>
  );
}

export function ForgotForm({ locale, t }: { locale: Locale; t: ResetText }) {
  const [state, action, pending] = useActionState<ForgotState, FormData>(requestPasswordReset, null);
  return (
    <div className="flex flex-col gap-4">
      {state === "SENT" ? (
        <p role="status" className="text-sm">
          {t.sent}
        </p>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">{t.address}</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? t.sending : t.send}
          </Button>
        </form>
      )}
      <BackToLogin locale={locale} t={t} />
    </div>
  );
}

export function ResetForm({ locale, t }: { locale: Locale; t: ResetText }) {
  const token = useSearchParams().get("token") ?? "";
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPassword, null);
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="locale" value={locale} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t.password}</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            aria-describedby="password-hint"
            aria-invalid={state?.error === "short" || undefined}
          />
          <p id="password-hint" className="text-xs text-muted-foreground">
            {t.passwordHint}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm">{t.confirm}</Label>
          <Input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
            aria-invalid={state?.error === "mismatch" || undefined}
          />
        </div>
        {state && (
          <p role="alert" className="text-sm text-destructive">
            {t.errors[state.error]}
          </p>
        )}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t.saving : t.save}
        </Button>
      </form>
      {state?.error === "invalid" ? (
        <Link
          href={localizePath(locale, "/forgot-password")}
          className="self-center rounded-md px-2 py-2.5 text-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t.askAgain}
        </Link>
      ) : (
        <BackToLogin locale={locale} t={t} />
      )}
    </div>
  );
}
