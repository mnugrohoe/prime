"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, Fragment, Suspense, use, useEffect, useState } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { localizePath, stripLocale, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { sectionFromSlug } from "@/lib/settings-sections";

// The desktop top bar (F10, DESIGN.md §5, Q94): slim and sticky, it keeps where you are in sight
// after the page title scrolls away: Accounts › BCA, Settings › Categories. The bell (R2) and the
// command palette button (R4.8) join on the right when they ship; until then the right side is empty.
// A page with a name the path does not carry (an account) gives it with <TopBarTitle>.

export interface TopBarText {
  items: Messages["nav"]["items"];
  settings: string;
  label: string;
}

/** The page's own name, and the crumb between its section and it (Accounts › BCA › Reconcile). */
interface PageTitle {
  title: string;
  parent?: Crumb;
}

const TitleContext = createContext<((title: PageTitle | null) => void) | null>(null);
const CurrentTitle = createContext<PageTitle | null>(null);

export function TopBarProvider({ children }: { children: React.ReactNode }) {
  const [title, setTitle] = useState<PageTitle | null>(null);
  return (
    <TitleContext value={setTitle}>
      <CurrentTitle value={title}>{children}</CurrentTitle>
    </TitleContext>
  );
}

/** Names the current page in the top bar, for a path the bar cannot name (an account's page). */
export function TopBarTitle({ title, parent }: { title: string; /** A crumb between the section and this page. */ parent?: Crumb }) {
  const set = use(TitleContext);
  const parentLabel = parent?.label;
  const parentHref = parent?.href;
  useEffect(() => {
    set?.({ title, parent: parentLabel ? { label: parentLabel, href: parentHref } : undefined });
    return () => set?.(null);
  }, [set, title, parentLabel, parentHref]);
  return null;
}

export interface Crumb {
  label: string;
  href?: string;
}

function crumbsFor(route: string, text: TopBarText, page: PageTitle | null): Crumb[] {
  const title = page?.title ?? null;
  const [first, second] = route.split("/").filter(Boolean);
  if (first === "settings") {
    const section = second ? sectionFromSlug(second) : undefined;
    return section ? [{ label: text.settings, href: "/settings" }, { label: text.items[section] }] : [{ label: text.settings }];
  }
  if (first === "design" && second === "system") return [{ label: text.items.designSystem }];
  if (first === "dashboard") return [{ label: text.items.dashboard }];
  // a route slug names its nav item in camelCase: analytics-accounts is analyticsAccounts
  const key = first?.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  const top = key && key in text.items ? text.items[key as keyof TopBarText["items"]] : null;
  if (!top) return [];
  if (!second) return [{ label: top }];
  if (!title) return [{ label: top, href: `/${first}` }];
  return [{ label: top, href: `/${first}` }, ...(page?.parent ? [page.parent] : []), { label: title }];
}

const barClass = "flex h-12 shrink-0 items-center gap-4 border-b bg-background px-6";

export function TopBar({ actions, ...props }: { locale: Locale; text: TopBarText; /** The search and the bell, on the right. */ actions?: React.ReactNode }) {
  return (
    <div data-top-bar="" className={`sticky top-0 z-10 ${barClass}`}>
      <Suspense fallback={null}>
        <Crumbs {...props} />
      </Suspense>
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  );
}

/** The bar in place, for the design system page: not sticky, the crumbs given. */
export function TopBarPreview({ locale, crumbs, label }: { locale: Locale; crumbs: Crumb[]; label: string }) {
  return (
    <div className={`${barClass} w-full rounded-xl border`}>
      <CrumbList locale={locale} crumbs={crumbs} label={label} />
    </div>
  );
}

function Crumbs({ locale, text }: { locale: Locale; text: TopBarText }) {
  const route = stripLocale(usePathname());
  const crumbs = crumbsFor(route, text, use(CurrentTitle));
  return <CrumbList locale={locale} crumbs={crumbs} label={text.label} />;
}

/** A trail of crumbs; also the phone's in-page breadcrumb, where there is no top bar (Reconcile). */
export function CrumbList({ locale, crumbs, label }: { locale: Locale; crumbs: Crumb[]; label: string }) {
  if (crumbs.length === 0) return null;
  return (
    <Breadcrumb aria-label={label} className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map((crumb, i) => (
          <Fragment key={`${i}-${crumb.label}`}>
            {i > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem className="min-w-0">
              {crumb.href && i < crumbs.length - 1 ? (
                <BreadcrumbLink
                  render={<Link href={localizePath(locale, crumb.href)} />}
                  className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {crumb.label}
                </BreadcrumbLink>
              ) : i === crumbs.length - 1 ? (
                <BreadcrumbPage className="truncate font-medium">{crumb.label}</BreadcrumbPage>
              ) : (
                <span>{crumb.label}</span>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
