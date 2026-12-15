"use client";

import { useEffect, useState } from "react";
import { enGB, id, ja, ko, zhCN, zhTW } from "react-day-picker/locale";
import { Calendar } from "@/components/ui/calendar";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDevice } from "@/components/device";
import { chatDays } from "./chat.actions";
import type { ChatText } from "./chat-reply";

// The date jump (owner 2026-12-15, like WhatsApp): a calendar with a dot on every day that has chat. A day
// with no chat cannot be picked once the month is known. A popover on a computer, a bottom drawer on a phone.

const locales = { "en-GB": enGB, "id-ID": id, "ko-KR": ko, "ja-JP": ja, "zh-CN": zhCN, "zh-TW": zhTW } as const;

const toDate = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};
const toDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const toMonth = (date: Date) => toDay(date).slice(0, 7);

export function DayJump({ today, intlLocale, text, onPick, trigger }: { today: string; intlLocale: string; text: ChatText; onPick: (day: string) => void; trigger: React.ReactElement }) {
  const phone = useDevice() === "phone";
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => toDate(today));
  // the days known per month; a month not read yet has no entry, so nothing is greyed while it loads
  const [known, setKnown] = useState<Record<string, string[]>>({});
  const key = toMonth(month);

  useEffect(() => {
    if (!open || known[key]) return;
    let cancelled = false;
    chatDays(key).then((result) => {
      if (!cancelled && result.ok) setKnown((all) => ({ ...all, [key]: result.data.days }));
    });
    return () => {
      cancelled = true;
    };
  }, [open, key, known]);

  const days = known[key];
  const marked = (days ?? []).map(toDate);
  const body = (
    <Calendar
      mode="single"
      month={month}
      onMonthChange={setMonth}
      locale={locales[intlLocale as keyof typeof locales] ?? enGB}
      selected={undefined}
      onSelect={(date) => {
        if (!date) return;
        setOpen(false);
        onPick(toDay(date));
      }}
      disabled={days ? (date) => !days.includes(toDay(date)) : undefined}
      modifiers={{ chat: marked }}
      modifiersClassNames={{ chat: "after:absolute after:bottom-1 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-primary" }}
      className="mx-auto"
    />
  );

  if (phone) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger render={trigger} />
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{text.jump}</DrawerTitle>
            <DrawerDescription>{text.jumpHint}</DrawerDescription>
          </DrawerHeader>
          <div className="pb-6">{body}</div>
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent className="w-auto p-0" align="center">
        <p className="px-3 pt-3 text-xs text-muted-foreground">{text.jumpHint}</p>
        {body}
      </PopoverContent>
    </Popover>
  );
}
