"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellIcon } from "lucide-react";

/** The bell in the top bar (desktop): the unread count, read again as the path changes and when the tab comes back (audit 014 N5). */
export function TopBarBell({ href, label, unreadLabel, unread }: { href: string; label: string; unreadLabel: string; unread: () => Promise<number> }) {
  const path = usePathname();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let current = true;
    const read = () => void unread().then((n) => current && setCount(n)).catch(() => undefined);
    read();
    const onVisible = () => document.visibilityState === "visible" && read();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [unread, path]);
  return (
    <Link
      href={href}
      aria-label={count ? `${label}: ${unreadLabel.replace("{count}", String(count))}` : label}
      className="relative flex size-8 items-center justify-center rounded-full border bg-card outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      <BellIcon className="size-4" aria-hidden />
      {count > 0 && (
        <span aria-hidden className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-[0.625rem] font-medium text-background tabular-nums">
          {count}
        </span>
      )}
    </Link>
  );
}
