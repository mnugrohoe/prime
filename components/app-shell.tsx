import { Suspense } from "react";
import { ArrowLeftRightIcon, ReceiptTextIcon, TrendingUpIcon } from "lucide-react";
import { cn } from "cn";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar, NavSearchDialog, searchEntries, type SidebarUser } from "@/components/sidebar";
import { StatesProvider } from "@/components/states";
import { MoneyNav, PhoneBack, TabBar } from "@/components/tabbar";
import { TopBar, TopBarBell, TopBarProvider } from "@/components/top-bar";
import { OfflineBanner } from "@/components/offline-banner";
import { DebugBar } from "@/components/debug-bar";
import { DeviceProvider } from "@/components/device";
import { getDevice } from "@/lib/device";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { HOME_PATH, logout, requireSession } from "@/features/auth";
import { pushPublicKey } from "@/features/reminders";
import { PushPrompt } from "@/features/reminders/client";
import { unreadNotifications } from "@/features/notifications";
import { InstallGuideOnce } from "@/features/settings";
import { addActions, type AddActionKey } from "@/features/search";

// The app's frame, one per device (DESIGN.md §5): the server reads the device (lib/device.ts) and sends
// the phone frame (tab bar, More page) or the desktop frame (the sidebar),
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
  const tabText = {
    dashboard: messages.nav.tabs.home,
    transactions: messages.nav.items.transactions,
    money: messages.nav.tabs.money,
    chat: messages.nav.items.chat,
    more: messages.nav.tabs.more,
    label: messages.nav.tabs.label,
  };
  const sidebar = {
    locale,
    homeHref,
    messages: { app: messages.app, nav: messages.nav, user: messages.user },
    logoutAction: logout,
  };

  return (
    <DeviceProvider device={device}>
      <SidebarProvider isMobile={phone}>
        {/* a phone has no sidebar: the tab bar's More page lists every page and the settings */}
        {!phone && (
          <Suspense fallback={<AppSidebar {...sidebar} user={null} />}>
            <SessionSidebar {...sidebar} labels={{ people: messages.people, roles: messages.roles }} />
          </Suspense>
        )}
        {/* --top-bar: the height of the desktop top bar, for anything else that sticks to the top */}
        <TopBarProvider>
          <div className={cn("flex min-w-0 flex-1 flex-col", phone ? "[--top-bar:0px]" : "[--top-bar:3rem]")}>
            {!phone && (
              <TopBar
                locale={locale}
                text={{ items: messages.nav.items, settings: messages.settings.title, label: messages.nav.topBar }}
                actions={
                  <Suspense fallback={null}>
                    <SessionTopBarTools locale={locale} messages={messages} />
                  </Suspense>
                }
              />
            )}
            <OfflineBanner text={messages.states.offline} />
            {/* on a phone there is no header (antislop audit 004 #4, owner 2026-12-05): each page starts with its
                own title, the tab bar has the pages and More the sidebar with the logo. Room is kept for the
                notch on top and for the tab bar and the home indicator below. */}
            <main
              className={cn("mx-auto w-full max-w-360 flex-1", phone && "pt-[env(safe-area-inset-top)] pb-[calc(5.5rem+env(safe-area-inset-bottom))]")}
            >
              {phone && (
                <Suspense fallback={null}>
                  <PhoneBack locale={locale} home={messages.nav.items.dashboard} more={messages.nav.tabs.more} />
                  <MoneyNav locale={locale} label={messages.nav.tabs.money} names={messages.nav.items} />
                </Suspense>
              )}
              <StatesProvider messages={messages.states} homeHref={homeHref}>
                {children}
              </StatesProvider>
            </main>
          </div>
        </TopBarProvider>
        {phone && (
          <>
            <InstallGuideOnce t={messages.settings.install} />
            <Suspense fallback={<TabBar locale={locale} text={tabText} />}>
              <SessionTabBar locale={locale} text={tabText} unread={unreadNotifications} />
            </Suspense>
          </>
        )}
        <PushPrompt publicKey={pushPublicKey()} waitForGuide={phone} t={messages.settings.alerts.prompt} />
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

/** The tab bar with your avatar on Profile; the plain bar shows while the session is read. */
async function SessionTabBar(props: Omit<React.ComponentProps<typeof TabBar>, "userName">) {
  const current = await requireSession();
  return <TabBar {...props} userName={current.name} />;
}

const actionIcons: Record<AddActionKey, React.ReactNode> = {
  expense: <ReceiptTextIcon />,
  income: <TrendingUpIcon />,
  transfer: <ArrowLeftRightIcon />,
};

/** The search (Ctrl K) and the bell on the top bar's right; the search lists what this role may open, and as
 * the command palette (R4.8) the add actions and the transactions, assets and vendors that match. */
async function SessionTopBarTools({ locale, messages }: { locale: Locale; messages: Messages }) {
  const current = await requireSession();
  const { palette } = messages.nav;
  const actions = addActions.map((action) => ({ href: localizePath(locale, action.url), label: palette.actions[action.key], group: palette.add, icon: actionIcons[action.key] }));
  return (
    <>
      <NavSearchDialog
        compact
        entries={searchEntries(current.role, messages.nav, (url) => localizePath(locale, url))}
        text={messages.nav.search}
        palette={{ actions, locale, text: { placeholder: palette.placeholder, searching: palette.searching, failed: palette.failed, kinds: palette.kinds } }}
      />
      <TopBarBell href={localizePath(locale, "/notifications")} label={messages.nav.items.notifications} unreadLabel={messages.dashboard.unreadCount} unread={unreadNotifications} />
    </>
  );
}
