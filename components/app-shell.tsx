import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "cn";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar, type SidebarUser } from "@/components/sidebar";
import { StatesProvider } from "@/components/states";
import { TabBar } from "@/components/tabbar";
import { OfflineBanner } from "@/components/offline-banner";
import { DebugBar } from "@/components/debug-bar";
import { DeviceProvider } from "@/components/device";
import { getDevice } from "@/lib/device";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { HOME_PATH, logout, requireSession } from "@/features/auth";
import { InstallGuideOnce } from "@/features/settings";

// The app's frame, one per device (DESIGN.md §5): the server reads the device (lib/device.ts) and sends
// the phone frame (mark on top, tab bar, the sidebar as a sheet) or the desktop frame (the sidebar),
// never both. The device is read behind Suspense (Cache Components); it needs no I/O, so the frame
// streams at once. The session is read behind its own Suspense; requireSession() also ends
// raised-version and locked sessions (Q78).
export async function AppShell({ children }: { children: React.ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  return (
    <Suspense fallback={<div className="min-h-svh w-full bg-background" />}>
      <DeviceShell locale={locale} messages={messages}>
        {children}
      </DeviceShell>
    </Suspense>
  );
}

async function DeviceShell({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: React.ReactNode;
}) {
  const device = await getDevice();
  const phone = device === "phone";
  const homeHref = localizePath(locale, HOME_PATH);
  const sidebar = {
    locale,
    homeHref,
    messages: { app: messages.app, nav: messages.nav, user: messages.user },
    logoutAction: logout,
  };

  return (
    <DeviceProvider device={device}>
      <SidebarProvider isMobile={phone}>
        <Suspense fallback={<AppSidebar {...sidebar} user={null} />}>
          <SessionSidebar {...sidebar} labels={{ people: messages.people, roles: messages.roles }} />
        </Suspense>
        <div className="flex min-w-0 flex-1 flex-col">
          {/* phone: the mark on top; the tab bar below has the pages, and More opens the sidebar sheet (F10) */}
          {phone && (
            <header className="sticky top-0 z-10 flex h-14 items-center gap-1 border-b bg-background px-3">
              <Link
                href={homeHref}
                className="rounded-lg p-1.5 outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Image src="/img/prime-logo.avif" alt={messages.app.name} width={29} height={32} />
              </Link>
            </header>
          )}
          <OfflineBanner text={messages.states.offline} />
          {/* on a phone, room for the tab bar and the home indicator */}
          <main
            className={cn("mx-auto w-full max-w-300 flex-1", phone && "pb-[calc(4.5rem+env(safe-area-inset-bottom))]")}
          >
            <StatesProvider messages={messages.states} homeHref={homeHref}>
              {children}
            </StatesProvider>
          </main>
        </div>
        {phone && (
          <>
            <InstallGuideOnce t={messages.settings.install} />
            <TabBar
              locale={locale}
              text={{
                dashboard: messages.nav.tabs.home,
                transactions: messages.nav.items.transactions,
                accounts: messages.nav.items.accounts,
                more: messages.nav.tabs.more,
                label: messages.nav.tabs.label,
              }}
            />
          </>
        )}
        <Suspense fallback={null}>
          <DebugBar t={messages.settings.developer.bar} />
        </Suspense>
      </SidebarProvider>
    </DeviceProvider>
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
