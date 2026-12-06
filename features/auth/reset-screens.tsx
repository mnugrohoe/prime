import { Suspense } from "react";
import { io } from "next/cache";
import type { Metadata } from "next";
import Image from "next/image";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { recordLog } from "@/lib/app-log";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { findResetTokenOwner } from "@/features/users";
import { ForgotForm, ResetForm, ResetLinkInvalid } from "./reset-forms";

// "Forgot password?" and the page the emailed link opens (F7, docs/02-DESIGN.md §3.2), in the same
// card as the login.

export async function generateForgotMetadata(): Promise<Metadata> {
  const { auth } = await getMessages();
  return { title: auth.reset.forgotTitle };
}

export async function generateResetMetadata(): Promise<Metadata> {
  const { auth } = await getMessages();
  return { title: auth.reset.resetTitle };
}

/** The login card's frame; each form writes its own heading, so a result can be the title (owner 2026-12-06). */
async function AuthCard({ children }: { children: React.ReactNode }) {
  const { app } = await getMessages();
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center gap-4 text-center">
          <Image src="/img/prime-logo-horizontal.avif" alt={app.name} width={145} height={40} priority className="mx-auto" />
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  );
}

export async function ForgotScreen() {
  const [locale, { auth }] = await Promise.all([getLocale(), getMessages()]);
  return (
    <AuthCard>
      <ForgotForm locale={locale} t={auth.reset} />
    </AuthCard>
  );
}

export async function ResetScreen({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [locale, { auth, common }] = await Promise.all([getLocale(), getMessages()]);
  return (
    <AuthCard>
      {/* the token is a request value (?token=), so the form streams in behind this boundary */}
      <Suspense fallback={<Skeleton role="status" aria-label={auth.login.loading} className="h-44 w-full" />}>
        <ResetBody searchParams={searchParams} locale={locale} t={auth.reset} toggle={common} />
      </Suspense>
    </AuthCard>
  );
}

/** Checks the link as the page opens (owner 2026-12-06): a dead link says so before any typing. */
async function ResetBody({
  searchParams,
  locale,
  t,
  toggle,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  locale: Locale;
  t: Messages["auth"]["reset"];
  toggle: Messages["common"];
}) {
  const raw = (await searchParams).token;
  // the token check reads the clock (expires_at): at request time, never in the prerendered shell
  await io();
  const token = typeof raw === "string" && /^[A-Za-z0-9_-]{43}$/.test(raw) ? raw : null;
  let owner: Awaited<ReturnType<typeof findResetTokenOwner>> = null;
  if (token) {
    try {
      owner = await findResetTokenOwner(token);
    } catch (error) {
      // the save checks the token again; a lookup failure only loses the login shown above the form
      await recordLog("auth.resetOwner", error instanceof Error ? error.message : String(error));
      return <p role="alert" className="text-sm text-destructive">{t.errors.storage}</p>;
    }
  }
  if (!token || !owner) return <ResetLinkInvalid locale={locale} t={t} />;
  return <ResetForm locale={locale} t={t} toggle={toggle} token={token} owner={owner} />;
}
