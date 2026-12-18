"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRightIcon,
  CalendarDaysIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  FuelIcon,
  HandCoinsIcon,
  TargetIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  TrendingUpIcon,
  WrenchIcon,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { EntryMode } from "@/features/categories/client";
import { useHomeEntry } from "./home-entry";

// Home's shortcuts on a phone (owner 2026-12-05, audit 004 #6): the card is titled (owner 2026-12-08,
// audit 011: "what button is this") and its See more opens every shortcut in a centered pop-up, not a
// sheet from the bottom. The first four stay on the card. Add expense, Add income and Transfer open the entry
// form on Home itself (owner 2026-12-09); their links to Transactions are the fallback outside Home.

export interface ShortcutsText {
  title: string;
  seeMore: string;
  /** Headings in See more: what opens a form, and what opens a page. */
  add: string;
  open: string;
  close: string;
  labels: Record<ShortcutKey, string>;
}

type ShortcutKey = "expense" | "income" | "transfer" | "recurring" | "budget" | "debts" | "fuel" | "maintenance" | "todo" | "dates";

const items: { key: ShortcutKey; url: string; icon: React.ReactNode; add?: EntryMode }[] = [
  { key: "expense", url: "/transactions?add=EXPENSE", icon: <ReceiptTextIcon />, add: "EXPENSE" },
  { key: "income", url: "/transactions?add=INCOME", icon: <TrendingUpIcon />, add: "INCOME" },
  { key: "transfer", url: "/transactions?add=TRANSFER", icon: <ArrowLeftRightIcon />, add: "TRANSFER" },
  { key: "recurring", url: "/recurring", icon: <RefreshCwIcon /> },
  { key: "budget", url: "/budget", icon: <TargetIcon /> },
  { key: "debts", url: "/debts", icon: <HandCoinsIcon /> },
  { key: "fuel", url: "/fuel", icon: <FuelIcon /> },
  { key: "maintenance", url: "/maintenance", icon: <WrenchIcon /> },
  { key: "todo", url: "/todo", icon: <ClipboardListIcon /> },
  { key: "dates", url: "/important-dates", icon: <CalendarDaysIcon /> },
];

const ON_CARD = 4;

export function Shortcuts({ locale, text, children }: { locale: Locale; text: ShortcutsText; /** Under the shortcuts, in the same card: the line to the assistant (audit 014 R1). */ children?: React.ReactNode }) {
  const href = (url: string) => localizePath(locale, url);
  const [all, setAll] = useState(false);
  return (
    <section aria-labelledby="dash-shortcuts" className="flex flex-col gap-2 rounded-xl border bg-card shadow-card px-2 pt-2 pb-3">
      <div className="flex items-center justify-between gap-2 pl-2">
        <h2 id="dash-shortcuts" className="font-heading text-base font-semibold">
          {text.title}
        </h2>
        <Dialog open={all} onOpenChange={setAll}>
          <DialogTrigger className="flex min-h-11 items-center gap-0.5 rounded-lg px-2 text-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
            {text.seeMore}
            <ChevronRightIcon className="size-4" />
          </DialogTrigger>
          <DialogContent closeLabel={text.close}>
            <DialogTitle>{text.title}</DialogTitle>
            {[
              { title: text.add, list: items.filter((item) => item.add) },
              { title: text.open, list: items.filter((item) => !item.add) },
            ].map((group) => (
              <div key={group.title} className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">{group.title}</h3>
                <Grid list={group.list} href={href} text={text} onOpen={() => setAll(false)} />
              </div>
            ))}
          </DialogContent>
        </Dialog>
      </div>
      <Grid list={items.slice(0, ON_CARD)} href={href} text={text} />
      {children}
    </section>
  );
}

function Grid({
  list,
  href,
  text,
  onOpen,
}: {
  list: typeof items;
  href: (url: string) => string;
  text: ShortcutsText;
  /** After a shortcut opens the entry form: the pop-up of every shortcut closes. */
  onOpen?: () => void;
}) {
  const home = useHomeEntry();
  const face = "group/short flex w-full flex-col items-center gap-1.5 rounded-xl py-1 text-center text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const inner = (item: (typeof items)[number]) => (
    <>
      <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground transition-colors group-hover/short:bg-accent [&_svg]:size-5">
        {item.icon}
      </span>
      <span className="line-clamp-2">{text.labels[item.key]}</span>
    </>
  );
  return (
    <ul className="grid grid-cols-4 gap-2">
      {list.map((item) => (
        <li key={item.key}>
          {home && item.add ? (
            <button
              type="button"
              className={`${face} cursor-pointer`}
              onClick={() => {
                onOpen?.();
                home.add(item.add!);
              }}
            >
              {inner(item)}
            </button>
          ) : (
            <Link href={href(item.url)} className={face}>
              {inner(item)}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
