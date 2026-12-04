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
  const [locale, { app, auth }] = await Promise.all([getLocale(), getMessages()]);

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <Image src="/img/prime-logo.avif" alt="" width={48} height={48} priority className="mx-auto" />
          <h1 className="font-heading text-2xl font-medium">{app.name}</h1>
          <CardDescription>{app.description}</CardDescription>
        </CardHeader>
        <CardContent>
          {/* the form reads ?next=, a request value, so it streams in behind this boundary */}
          <Suspense fallback={<LoginFormSkeleton label={auth.login.loading} />}>
            <LoginForm locale={locale} messages={auth} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

function LoginFormSkeleton({ label }: { label: string }) {
  return (
    <div aria-label={label} aria-busy className="flex flex-col gap-4">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="mt-2 h-10 w-full rounded-lg" />
    </div>
  );
}
