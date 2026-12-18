"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SendHorizontalIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { PRIME_MODEL } from "@/features/assistant/client";
import { MODEL_COOKIE, sendMessage } from "@/features/chat/client";
import { localizePath, type Locale } from "@/lib/i18n/config";

// The assistant from Home (owner 2026-12-17): a line typed or tapped here goes to the chat, which opens with the answer.

export interface QuickChatText {
  title: string;
  placeholder: string;
  send: string;
  failed: string;
  /** The chips' labels in the reader's language (audit 2026-12-17 N3). */
  ask: { balance: string; budget: string; bills: string };
}

// Questions only: a tap on an example entry would save it. The chip shows the reader's language;
// what it sends is a line the dictionary reads, which knows Indonesian and English only.
const ASK = [
  { key: "balance", en: "balance", id: "saldo" },
  { key: "budget", en: "budget left", id: "sisa budget" },
  { key: "bills", en: "bills", id: "tagihan" },
] as const;

/** The model picked in the chat, so Home asks the same one. */
const pickedModel = () => decodeURIComponent(document.cookie.match(new RegExp(`(?:^|; )${MODEL_COOKIE}=([^;]*)`))?.[1] ?? "") || PRIME_MODEL;

export function QuickChat({ locale, text, bare = false }: { locale: Locale; text: QuickChatText; /** Inside another card, with no frame and no example chips (they are in the chat's empty state). */ bare?: boolean }) {
  const [line, setLine] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();

  const submit = (value: string) => {
    const clean = value.trim();
    if (!clean || busy) return;
    start(async () => {
      const sent = await sendMessage(clean, pickedModel()).catch(() => null);
      if (sent?.ok) {
        router.push(localizePath(locale, "/chat"));
        router.refresh(); // a chat seen a moment ago is still cached without this exchange
      } else toast.add({ title: text.failed, type: "error" });
    });
  };

  return (
    <section aria-label={text.title} className={bare ? "flex flex-col gap-2 px-1" : "flex flex-col gap-2 rounded-xl border bg-card shadow-card p-3"}>
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit(line);
        }}
      >
        <SparklesIcon aria-hidden className="size-4 shrink-0 text-primary" />
        <Input value={line} onChange={(event) => setLine(event.target.value)} placeholder={text.placeholder} aria-label={text.placeholder} maxLength={500} />
        <Button type="submit" size="icon" disabled={busy || !line.trim()} aria-label={text.send}>
          <SendHorizontalIcon aria-hidden />
        </Button>
      </form>
      {!bare && (
      <div className="flex flex-wrap gap-2">
        {ASK.map((ask) => (
          <Button key={ask.key} type="button" variant="outline" size="sm" className="shrink-0 rounded-full" disabled={busy} onClick={() => submit(locale === "en" ? ask.en : ask.id)}>
            {text.ask[ask.key]}
          </Button>
        ))}
      </div>
      )}
    </section>
  );
}
