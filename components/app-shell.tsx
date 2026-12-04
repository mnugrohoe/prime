import { Suspense } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar, type SidebarUser } from "@/components/sidebar";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { logout, requireSession } from "@/features/auth";

// The session is read behind Suspense (Cache Components) so the shell renders at once;
// requireSession() also ends raised-version and locked sessions (Q78).
export async function AppShell({ children }: { children: React.ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  const sidebar = {
    locale,
    messages: { app: messages.app, nav: messages.nav, user: messages.user },
    logoutAction: logout,
  };

  return (
    <SidebarProvider>
      <Suspense fallback={<AppSidebar {...sidebar} user={null} />}>
        <SessionSidebar {...sidebar} />
      </Suspense>
      <main className="flex-1">{children}</main>
    </SidebarProvider>
  );
}

async function SessionSidebar(props: Omit<React.ComponentProps<typeof AppSidebar>, "user">) {
  const current = await requireSession();
  const user: SidebarUser = { name: current.name, person: current.person ?? "", role: current.role };
  return <AppSidebar {...props} user={user} />;
}
