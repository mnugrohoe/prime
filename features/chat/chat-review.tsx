"use client";

import { PageTabs } from "@/components/page-tabs";
import { useState, useTransition } from "react";
import { ChevronDownIcon } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { ChatExport } from "./chat-export";
import { addKeyword } from "./chat.actions";
import type { ReviewData } from "./chat.review";
import type { ChatText } from "./chat-reply";

// The chat review (C7b): numbers first, then the phrases the bot could not read, each with a one-tap way to teach it.

export function ChatReview({ data, text }: { data: ReviewData; text: ChatText }) {
  const t = text.review;
  const { numbers: n } = data;
  const [missed, setMissed] = useState(data.misses);
  const [busy, start] = useTransition();
  const share = (part: number) => (n.replies === 0 ? null : t.share.replace("{percent}", String(Math.round((part / n.replies) * 100))));
  const tiles: { label: string; value: number; note?: string | null }[] = [
    { label: t.replies, value: n.replies },
    { label: t.unknown, value: n.unknown, note: share(n.unknown) },
    { label: t.errors, value: n.errors, note: share(n.errors) },
    { label: t.asks, value: n.asks, note: share(n.asks) },
    { label: t.saved, value: n.saved },
    { label: t.undone, value: n.undone },
    { label: t.corrected, value: n.corrected },
    { label: t.repeated, value: n.repeated },
    { label: t.editedLater, value: n.editedLater },
    { label: t.deletedLater, value: n.deletedLater },
  ];

  function teach(phrase: string, categoryAppId: string) {
    start(async () => {
      const result = await addKeyword({ categoryAppId, phrase });
      if (result.ok) {
        setMissed((list) => list.filter((m) => m.phrase !== phrase));
        toast.add({ title: t.added, type: "success" });
      } else if (result.error.code === "CONFLICT") {
        toast.add({ title: t.taken.replace("{category}", String(result.error.details?.category ?? "")), type: "error" });
      } else toast.add({ title: text.failed, type: "error" });
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-lg font-semibold">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.subtitle}</p>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
        {tiles.map((tile) => (
          <div key={tile.label} className="flex flex-col gap-0.5 rounded-xl border p-3">
            <dt className="text-xs text-muted-foreground">{tile.label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{tile.value}</dd>
            {tile.note && <p className="text-xs text-muted-foreground">{tile.note}</p>}
          </div>
        ))}
      </dl>
      <PageTabs
        label={t.title}
        tabs={[
          { key: "misses", label: t.misses, content: (
      <section className="flex flex-col gap-2" aria-labelledby="chat-misses">
        <h2 id="chat-misses" className="sr-only">
          {t.misses}
        </h2>
        <p className="text-sm text-muted-foreground">{t.missesHint}</p>
        {missed.length === 0 ? (
          <p className="rounded-xl border p-4 text-center text-sm text-muted-foreground">{t.missesEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-xl border">
            {missed.map((miss) => (
              <li key={miss.phrase} className="flex items-center justify-between gap-3 p-3">
                <span className="min-w-0 truncate text-sm">
                  {miss.phrase}
                  {miss.count > 1 && <span className="text-muted-foreground"> × {miss.count}</span>}
                </span>
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button type="button" variant="outline" size="sm" disabled={busy} className="shrink-0" />}>
                    {t.addKeyword}
                    <ChevronDownIcon aria-hidden />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto">
                    <DropdownMenuGroup>
                      {data.categories.map((category) => (
                        <DropdownMenuItem key={category.appId} onClick={() => teach(miss.phrase, category.appId)}>
                          {category.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ))}
          </ul>
        )}
      </section>
          ) },
          { key: "model", label: t.model.title, content: (
      <section className="flex flex-col gap-2" aria-labelledby="chat-model">
        <h2 id="chat-model" className="sr-only">
          {t.model.title}
        </h2>
        <p className="text-sm text-muted-foreground">{t.model.hint}</p>
        {data.fallbacks.length === 0 ? (
          <p className="rounded-xl border p-4 text-center text-sm text-muted-foreground">{t.model.empty}</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="p-2 text-left font-medium">{t.model.reason}</th>
                  <th className="p-2 text-right font-medium">{t.model.calls}</th>
                  <th className="p-2 text-right font-medium">{t.model.accepted}</th>
                  <th className="p-2 text-right font-medium">{t.model.other}</th>
                  <th className="p-2 text-right font-medium">{t.model.failed}</th>
                  <th className="p-2 text-right font-medium">{t.model.tokens}</th>
                </tr>
              </thead>
              <tbody>
                {data.fallbacks.map((line) => (
                  <tr key={line.reason} className="border-t">
                    <td className="p-2">{t.model.reasons[line.reason as "no_route" | "category_none" | "partial_route"] ?? line.reason}</td>
                    <td className="p-2 text-right tabular-nums">{line.calls}</td>
                    <td className="p-2 text-right tabular-nums">{line.accepted}</td>
                    <td className="p-2 text-right tabular-nums">{line.other}</td>
                    <td className="p-2 text-right tabular-nums">{line.failed}</td>
                    <td className="p-2 text-right tabular-nums">{line.tokens}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
          ) },
          { key: "rooms", label: t.rooms.title, content: (
      <section className="flex flex-col gap-2" aria-labelledby="chat-rooms">
        <h2 id="chat-rooms" className="sr-only">
          {t.rooms.title}
        </h2>
        <p className="text-sm text-muted-foreground">{t.rooms.hint}</p>
        <ul className="flex flex-col divide-y rounded-xl border">
          {data.rooms.map((room) => (
            <li key={room.userId} className="flex items-center justify-between gap-3 p-3">
              <span className="min-w-0 text-sm">
                <span className="block truncate">{room.name}</span>
                <span className="block text-xs text-muted-foreground">{t.rooms.line.replace("{count}", String(room.messages)).replace("{date}", room.lastAt.slice(0, 10))}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <Link href={room.href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  {t.rooms.open}
                </Link>
                <ChatExport text={text} member={room.userId} label={t.rooms.export} />
              </span>
            </li>
          ))}
        </ul>
      </section>
          ) },
        ]}
      />
    </div>
  );
}
