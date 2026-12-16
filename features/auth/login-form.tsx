"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { login, type LoginState } from "./auth.actions";
import { UnlockRequest } from "./unlock-request";
import { PasswordInput } from "@/components/password-input";

export function LoginForm({
  locale,
  messages,
  toggle,
  next: nextPath,
}: {
  locale: Locale;
  messages: Messages["auth"];
  /** "Show password" and "Hide password" (common). */
  toggle: Pick<Messages["common"], "showPassword" | "hidePassword">;
  /** Where to go after signing in, when the page knows it (the OAuth consent page); otherwise ?next= from the proxy. */
  next?: string;
}) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, null);
  // where the proxy sent the user from; checked again on the server (safeNextPath)
  const params = useSearchParams();
  const next = nextPath ?? params.get("next") ?? "";
  // after a password reset the Sign in button passes the username along (owner 2026-12-06)
  const known = params.get("username") ?? "";
  const t = messages.login;

  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={next} />

        <div className="flex flex-col gap-2">
          <Label htmlFor="username">{t.username}</Label>
          <Input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            defaultValue={state?.username ?? known}
            aria-invalid={state?.error === "INVALID_CREDENTIALS" || undefined}
            aria-describedby={state ? "login-error" : undefined}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t.password}</Label>
          <PasswordInput
            id="password"
            name="password"
            showLabel={toggle.showPassword}
            hideLabel={toggle.hidePassword}
            autoComplete="current-password"
            required
            aria-invalid={state?.error === "INVALID_CREDENTIALS" || undefined}
            aria-describedby={state ? "login-error" : undefined}
          />
        </div>

        {state && (
          <p id="login-error" role="alert" className="text-sm text-destructive">
            {messages.errors[state.error]}
          </p>
        )}

        <Button type="submit" size="lg" disabled={pending} className="mt-2">
          {pending ? t.submitting : t.submit}
        </Button>
      </form>
      <Link
        href={localizePath(locale, "/forgot-password")}
        className="self-center rounded-md px-2 py-2.5 text-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {messages.reset.forgotLink}
      </Link>
      {state?.error === "LOCKED" && (
        // keyed by name: a new locked username gets a fresh request button
        <UnlockRequest key={state.username} username={state.username} messages={messages.unlock} />
      )}
    </div>
  );
}
