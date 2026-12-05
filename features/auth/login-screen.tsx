import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const { auth } = await getMessages();
  return { title: auth.login.title };
}

// Outside the (app) shell; the proxy sends signed-in users to the dashboard.
export async function LoginScreen() {
  const [locale, { app, auth, common }] = await Promise.all([getLocale(), getMessages()]);

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center gap-4 text-center">
          {/* the horizontal logo names the app (DESIGN.md §6); the heading names the page */}
          <Image
            src="/img/prime-logo-horizontal.avif"
            alt={app.name}
            width={145}
            height={40}
            priority
            className="mx-auto"
          />
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-xl font-semibold">{auth.login.title}</h1>
            <CardDescription>{auth.login.description}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {/* the form reads ?next=, a request value, so it streams in behind this boundary */}
          <Suspense fallback={<LoginFormSkeleton label={auth.login.loading} />}>
            <LoginForm locale={locale} messages={auth} toggle={common} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

function LoginFormSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-4">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="mt-2 h-10 w-full rounded-lg" />
    </div>
  );
}
