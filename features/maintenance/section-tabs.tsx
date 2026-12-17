import Link from "next/link";
import { localizePath, type Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

// One menu entry for servicing (owner 2026-12-17): what is due, and every rule and log, as two tabs.

export function SectionTabs({ locale, current, labels }: { locale: Locale; current: "due" | "all"; labels: { due: string; all: string; nav: string } }) {
  const tabs = [
    { key: "due", url: "/tasks", label: labels.due },
    { key: "all", url: "/maintenance", label: labels.all },
  ];
  return (
    <nav aria-label={labels.nav} className="flex gap-4 border-b">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={localizePath(locale, tab.url)}
          aria-current={tab.key === current ? "page" : undefined}
          className={cn("-mb-px flex min-h-11 items-center border-b-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-9", tab.key === current ? "border-primary font-medium" : "border-transparent text-muted-foreground")}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
