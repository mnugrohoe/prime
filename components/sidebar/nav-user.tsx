"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  CircleHelpIcon,
  EllipsisVerticalIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
  Settings2Icon,
  UserRoundIcon,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useTheme } from "next-themes";
import { getColorByString, getInitials } from "@/lib/utils";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import Link from "next/link";
import { useRef } from "react";

/** What the sidebar shows about the signed-in user. Filled from the session. */
export interface SidebarUser {
  name: string;
  /** Label of the login's default Person, such as "Husband" (Q42). Empty for admin. */
  person: string;
  role: string;
}

export function NavUser({
  locale,
  messages,
  user,
  logoutAction,
  household,
  profileLabel,
}: {
  household: { title: string; links: { href: string; label: string; icon: React.ReactNode }[] };
  profileLabel: string;
  locale: Locale;
  messages: Messages["user"];
  user: SidebarUser | null;
  logoutAction: (formData: FormData) => Promise<void>;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  // The form sits outside the menu: the menu content unmounts when it closes.
  const logoutForm = useRef<HTMLFormElement>(null);
  const { isMobile } = useSidebar();

  if (!user) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <div
            role="status"
            aria-label={messages.loading}
            className="flex items-center gap-2 px-1 py-2.5"
          >
            <Skeleton className="size-8 shrink-0 rounded-full group-data-[state=collapsed]:size-6" />
            <div className="grid flex-1 gap-1.5 group-data-[state=collapsed]:hidden">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-2.5 w-14" />
            </div>
          </div>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  const isDark = resolvedTheme === "dark";
  return (
    <SidebarMenu>
      <form ref={logoutForm} action={logoutAction} hidden>
        <input type="hidden" name="locale" value={locale} />
      </form>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />
            }
          >
            <User
              user={user}
              right={<EllipsisVerticalIcon className="ml-auto size-4" />}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <User user={user} />
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {household.links.length > 0 && (
              <>
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{household.title}</DropdownMenuLabel>
                  {household.links.map((link) => (
                    <DropdownMenuItem key={link.href} render={<Link href={link.href} />} className={isMobile ? "min-h-11" : undefined}>
                      {link.icon} {link.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuGroup>
              <DropdownMenuItem
                render={<Link href={localizePath(locale, "/settings/profile")} />}
                className={isMobile ? "min-h-11" : undefined}
              >
                <UserRoundIcon /> {profileLabel}
              </DropdownMenuItem>
              <DropdownMenuItem
                render={<Link href={localizePath(locale, "/settings")} />}
                className={isMobile ? "min-h-11" : undefined}
              >
                <Settings2Icon /> {messages.settings}
              </DropdownMenuItem>
              <DropdownMenuItem
                render={<Link href={localizePath(locale, "/settings/guide")} />}
                className={isMobile ? "min-h-11" : undefined}
              >
                <CircleHelpIcon /> {messages.guide}
              </DropdownMenuItem>
              <DropdownMenuCheckboxItem
                checked={isDark}
                onCheckedChange={(checked) =>
                  setTheme(checked ? "dark" : "light")
                }
                className={isMobile ? "min-h-11" : undefined}
                hideIndicator
              >
                {isDark ? (
                  <>
                    <SunIcon />
                    {messages.lightMode}
                  </>
                ) : (
                  <>
                    <MoonIcon />
                    {messages.darkMode}
                  </>
                )}
              </DropdownMenuCheckboxItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant="destructive"
                className={isMobile ? "min-h-11" : undefined}
                onClick={() => logoutForm.current?.requestSubmit()}
              >
                <LogOutIcon /> {messages.logOut}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

const User = ({
  user,
  right,
}: {
  user: SidebarUser;
  right?: React.ReactNode;
}) => {
  const subtitle = user.person || user.role;
  return (
    <>
      <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
        <Avatar className="size-8 group-data-[state=collapsed]:size-6">
          <AvatarFallback
            style={{ ...getColorByString(user.name).style }}
            className="group-data-[state=collapsed]:text-xs"
          >
            {getInitials(user.name)}
          </AvatarFallback>
        </Avatar>
        <div className="grid flex-1 text-left text-sm leading-tight">
          <span className="truncate font-medium">{user.name}</span>
          {subtitle && (
            <span className="truncate text-xs text-muted-foreground">
              {subtitle}
            </span>
          )}
        </div>
      </div>
      {right}
    </>
  );
};
