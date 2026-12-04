"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { login, type LoginState } from "./auth.actions";
import { UnlockRequest } from "./unlock-request";

export function LoginForm({ locale, messages }: { locale: Locale; messages: Messages["auth"] }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, null);
  // where the proxy sent the user from; checked again on the server (safeNextPath)
  const next = useSearchParams().get("next") ?? "";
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
            defaultValue={state?.username}
            aria-invalid={state?.error === "INVALID_CREDENTIALS" || undefined}
            aria-describedby={state ? "login-error" : undefined}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t.password}</Label>
          <Input
            id="password"
            name="password"
            type="password"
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
      {state?.error === "LOCKED" && (
        // keyed by name: a new locked username gets a fresh request button
        <UnlockRequest key={state.username} username={state.username} messages={messages.unlock} />
      )}
    </div>
  );
}
