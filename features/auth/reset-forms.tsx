"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CircleAlertIcon, CircleCheckIcon, MailCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { requestPasswordReset, resetPassword, type ForgotState, type ResetState } from "./reset.actions";
import { PasswordInput } from "@/components/password-input";

// The forms of "Forgot password?" and the emailed reset link (F7). Every outcome is its own clear
// screen (owner 2026-12-06): the email is on its way, the link no longer works, the password changed
// for this login. Nothing to guess, no silent redirect.

type ResetText = Messages["auth"]["reset"];

const linkClass =
  "self-center rounded-md px-2 py-2.5 text-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring";

function BackToLogin({ locale, t }: { locale: Locale; t: ResetText }) {
  return (
    <Link href={localizePath(locale, "/login")} className={linkClass}>
      {t.backToLogin}
    </Link>
  );
}

/** The heading of a form state: the page title and one line on what happens. */
function Intro({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col gap-1 text-center">
      <h1 className="font-heading text-xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

/** One outcome as the page itself: an icon, the result as the title, and what happens next. */
function Outcome({
  icon,
  tone,
  title,
  children,
}: {
  icon: React.ReactNode;
  tone: "good" | "problem";
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 text-center">
      <span
        className={
          tone === "good"
            ? "flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary [&_svg]:size-6"
            : "flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive [&_svg]:size-6"
        }
        aria-hidden
      >
        {icon}
      </span>
      <h1 className="font-heading text-xl font-semibold">{title}</h1>
      <div className="flex flex-col gap-2 text-sm text-muted-foreground">{children}</div>
    </div>
  );
}

export function ForgotForm({ locale, t }: { locale: Locale; t: ResetText }) {
  const [state, action, pending] = useActionState<ForgotState, FormData>(requestPasswordReset, null);
  return (
    <div className="flex flex-col gap-4">
      {state === "SENT" ? (
        <Outcome icon={<MailCheckIcon />} tone="good" title={t.sentTitle}>
          <p>{t.sent}</p>
        </Outcome>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          <Intro title={t.forgotTitle} description={t.forgotDescription} />
          <div className="flex flex-col gap-2">
            <Label htmlFor="login">{t.address}</Label>
            <Input id="login" name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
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

/** The emailed link no longer works (used, expired or unknown): say so before any typing. */
export function ResetLinkInvalid({ locale, t }: { locale: Locale; t: ResetText }) {
  return (
    <div className="flex flex-col gap-4">
      <Outcome icon={<CircleAlertIcon />} tone="problem" title={t.invalidTitle}>
        <p>{t.errors.invalid}</p>
      </Outcome>
      <Button size="lg" render={<Link href={localizePath(locale, "/forgot-password")} />} nativeButton={false}>
        {t.askAgain}
      </Button>
      <BackToLogin locale={locale} t={t} />
    </div>
  );
}

export function ResetForm({
  locale,
  t,
  toggle,
  token,
  owner,
}: {
  locale: Locale;
  t: ResetText;
  toggle: Pick<Messages["common"], "showPassword" | "hidePassword">;
  token: string;
  /** The login this link is for, checked when the page opened. */
  owner: { username: string; displayName: string };
}) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPassword, null);

  if (state && "done" in state) {
    return (
      <div className="flex flex-col gap-4">
        <Outcome icon={<CircleCheckIcon />} tone="good" title={t.doneTitle}>
          <p>{t.done.replace("{username}", `@${state.done}`)}</p>
        </Outcome>
        <Button
          size="lg"
          render={<Link href={`${localizePath(locale, "/login")}?username=${encodeURIComponent(state.done)}`} />}
          nativeButton={false}
        >
          {t.signIn}
        </Button>
      </div>
    );
  }
  if (state?.error === "invalid") return <ResetLinkInvalid locale={locale} t={t} />;

  const error = state && "error" in state ? state.error : null;
  return (
    <div className="flex flex-col gap-4">
      <Intro title={t.resetTitle} description={t.resetDescription} />
      <div className="flex flex-col gap-0.5 rounded-lg border bg-muted/40 px-3 py-2.5">
        <span className="text-xs text-muted-foreground">{t.account}</span>
        <span className="text-sm font-medium">{owner.displayName}</span>
        <span className="text-sm text-muted-foreground">@{owner.username}</span>
      </div>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="token" value={token} />
        {/* for password managers: the new password is saved for this login */}
        <input type="text" name="username" value={owner.username} autoComplete="username" readOnly hidden />
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t.password}</Label>
          <PasswordInput
            id="password"
            name="password"
            showLabel={toggle.showPassword}
            hideLabel={toggle.hidePassword}
            autoComplete="new-password"
            required
            minLength={8}
            aria-describedby="password-hint"
            aria-invalid={error === "short" || undefined}
          />
          <p id="password-hint" className="text-xs text-muted-foreground">
            {t.passwordHint}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm">{t.confirm}</Label>
          <PasswordInput
            id="confirm"
            name="confirm"
            showLabel={toggle.showPassword}
            hideLabel={toggle.hidePassword}
            autoComplete="new-password"
            required
            aria-invalid={error === "mismatch" || undefined}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t.errors[error]}
          </p>
        )}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t.saving : t.save}
        </Button>
      </form>
      <BackToLogin locale={locale} t={t} />
    </div>
  );
}
