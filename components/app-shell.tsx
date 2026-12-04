import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar, type SidebarUser } from "@/components/sidebar";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";

// Authenticated shell: sidebar on desktop. The phone tab bar joins here in the
// "App shell" task, and the session user in the login task.
export async function AppShell({ children }: { children: React.ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  const user: SidebarUser | null = null;

  return (
    <SidebarProvider>
      <AppSidebar
        locale={locale}
        messages={{ app: messages.app, nav: messages.nav, user: messages.user }}
        user={user}
      />
      <main className="flex-1">{children}</main>
    </SidebarProvider>
  );
}
