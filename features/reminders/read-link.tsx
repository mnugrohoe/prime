"use client";

import Link from "next/link";
import { cn } from "cn";
import { markRead } from "./reminder.actions";

// An item's name, opening what it is about; opening it marks the reminder read for this member only.

export function ReadLink({
  reminderId,
  href,
  className,
  children,
}: {
  reminderId: string;
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={cn("underline-offset-4 hover:underline", className)} onClick={() => void markRead(reminderId)}>
      {children}
    </Link>
  );
}
