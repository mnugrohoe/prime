import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { ForgotForm, ResetForm } from "./reset-forms";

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

async function AuthCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  const { app } = await getMessages();
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center gap-4 text-center">
          <Image src="/img/prime-logo-horizontal.avif" alt={app.name} width={145} height={40} priority className="mx-auto" />
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-xl font-semibold">{title}</h1>
            <CardDescription>{description}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  );
}

export async function ForgotScreen() {
  const [locale, { auth }] = await Promise.all([getLocale(), getMessages()]);
  return (
    <AuthCard title={auth.reset.forgotTitle} description={auth.reset.forgotDescription}>
      <ForgotForm locale={locale} t={auth.reset} />
    </AuthCard>
  );
}

export async function ResetScreen() {
  const [locale, { auth, common }] = await Promise.all([getLocale(), getMessages()]);
  return (
    <AuthCard title={auth.reset.resetTitle} description={auth.reset.resetDescription}>
      {/* the token is a request value (?token=), so the form streams in behind this boundary */}
      <Suspense fallback={<Skeleton role="status" aria-label={auth.login.loading} className="h-44 w-full" />}>
        <ResetForm locale={locale} t={auth.reset} toggle={common} />
      </Suspense>
    </AuthCard>
  );
}
