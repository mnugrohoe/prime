import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const { auth } = await getMessages();
  return { title: auth.login.title };
}

// Login screen (docs/02-DESIGN.md section 3.2). Outside the (app) shell. The proxy
// sends a signed-in user to the dashboard, so this only renders without a session.
export async function LoginScreen() {
  const [locale, { app, auth }] = await Promise.all([getLocale(), getMessages()]);

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <Image src="/img/prime-logo.avif" alt="" width={48} height={48} priority className="mx-auto" />
          <CardTitle className="font-heading text-2xl">{app.name}</CardTitle>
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
      <Skeleton className="mt-2 h-10 w-full rounded-4xl" />
    </div>
  );
}
