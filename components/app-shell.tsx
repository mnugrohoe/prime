import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar, type SidebarUser } from "@/components/sidebar";
import { StatesProvider } from "@/components/states";
import { DebugBar } from "@/components/debug-bar";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { localizePath } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { HOME_PATH, logout, requireSession } from "@/features/auth";

// The session is read behind Suspense (Cache Components) so the shell renders at once;
// requireSession() also ends raised-version and locked sessions (Q78).
export async function AppShell({ children }: { children: React.ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  const homeHref = localizePath(locale, HOME_PATH);
  const sidebar = {
    locale,
    homeHref,
    messages: { app: messages.app, nav: messages.nav, user: messages.user },
    logoutAction: logout,
  };

  return (
    <SidebarProvider>
      <Suspense fallback={<AppSidebar {...sidebar} user={null} />}>
        <SessionSidebar
          {...sidebar}
          labels={{ people: messages.people, roles: messages.roles }}
        />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone only: the sidebar is a closed sheet there, so its toggle lives here (F10 adds the tab bar). */}
        <header className="sticky top-0 z-10 flex h-14 items-center gap-1 border-b bg-background px-2 md:hidden">
          <SidebarTrigger
            label={messages.nav.toggleSidebar}
            className="size-11"
          />
          <Link
            href={homeHref}
            className="rounded-lg p-1.5 outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Image
              src="/img/prime-logo.avif"
              alt={messages.app.name}
              width={29}
              height={32}
            />
          </Link>
        </header>
        <main className="mx-auto w-full max-w-300 flex-1">
          <StatesProvider messages={messages.states} homeHref={homeHref}>
            {children}
          </StatesProvider>
        </main>
      </div>
      <Suspense fallback={null}>
        <DebugBar t={messages.settings.developer.bar} />
      </Suspense>
    </SidebarProvider>
  );
}

// Stored values stay as they are (Suami, ADMIN); the UI shows the locale's label (DESIGN.md §7).
async function SessionSidebar({
  labels,
  ...props
}: Omit<React.ComponentProps<typeof AppSidebar>, "user"> & {
  labels: Pick<Messages, "people" | "roles">;
}) {
  const current = await requireSession();
  const user: SidebarUser = {
    name: current.name,
    person: current.person ? labels.people[current.person] : "",
    role: labels.roles[current.role],
  };
  return <AppSidebar {...props} user={user} role={current.role} />;
}
