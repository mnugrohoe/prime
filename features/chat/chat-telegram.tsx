"use client";

import { useState, useTransition } from "react";
import { SendIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import { linkTelegram, unlinkTelegram } from "@/features/telegram/telegram.actions";
import type { ChatText } from "./chat-reply";

// Links this member's Telegram chat to the assistant (C6): a one-time code to send to the bot, or unlinking.

export function TelegramLink({ linked: initial, text }: { linked: boolean; text: ChatText }) {
  const t = text.telegram;
  const [linked, setLinked] = useState(initial);
  const [code, setCode] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function generate() {
    start(async () => {
      const result = await linkTelegram();
      if (result.ok) setCode(result.data.code);
      else toast.add({ title: text.failed, type: "error" });
    });
  }

  function unlink() {
    start(async () => {
      const result = await unlinkTelegram();
      if (result.ok) {
        setLinked(false);
        setCode(null);
      } else toast.add({ title: text.failed, type: "error" });
    });
  }

  return (
    <Popover>
      <PopoverTrigger render={<Button type="button" variant="ghost" size="icon" aria-label={t.title} />}>
        <SendIcon aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-3">
        <p className="text-sm font-medium">{t.title}</p>
        {linked ? (
          <>
            <p className="text-sm text-muted-foreground">{t.linked}</p>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={unlink}>
              {t.unlink}
            </Button>
          </>
        ) : code ? (
          <>
            <p className="text-sm text-muted-foreground">{t.send}</p>
            <code className="rounded-md bg-muted px-3 py-2 text-center text-base font-semibold tracking-wider select-all">/start {code}</code>
            <p className="text-xs text-muted-foreground">{t.expires}</p>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{t.intro}</p>
            <Button type="button" size="sm" disabled={busy} onClick={generate}>
              {t.generate}
            </Button>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
