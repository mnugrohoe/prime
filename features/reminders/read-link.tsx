"use client";

import Link from "next/link";
import { markRead } from "./reminder.actions";

// An item's name, opening what it is about; opening it marks the reminder read for this member only.

export function ReadLink({ reminderId, href, children }: { reminderId: string; href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="underline-offset-4 hover:underline" onClick={() => void markRead(reminderId)}>
      {children}
    </Link>
  );
}
