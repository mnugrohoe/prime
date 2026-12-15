"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { MessageCircleIcon, SendIcon } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { EmptyState } from "@/components/states";
import { undoneIds, type BotReply } from "@/features/assistant/client";
import type { ActionResult } from "@/lib/action-result";
import type { NumberFormat } from "@/lib/money";
import { pickOption, sendMessage, undoSave } from "./chat.actions";
import type { ChatMessage } from "./chat.store";
import { ReplyView, type ChatText } from "./chat-reply";

// The conversation (C5, a beta for Developers): messages on a scrolling log, the composer under it. A
// sent message shows at once; the bot's reply joins when the action answers. Phone and desktop differ
// only in the frame around it (chat.phone.tsx, chat.desktop.tsx).

type Answer = ActionResult<{ member?: ChatMessage; bot: ChatMessage }>;

export function ChatPanel({ initial, text, format, className }: { initial: ChatMessage[]; text: ChatText; format: NumberFormat; className?: string }) {
  const [messages, setMessages] = useState(initial);
  const [draft, setDraft] = useState("");
  const [busy, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const replies = messages.flatMap((m) => (m.payload.author === "bot" ? [m.payload.reply] : []));
  const undone = undoneIds(replies);
  const lastId = messages.at(-1)?.id;

  function settle(result: Answer, pending?: string) {
    if (!result.ok) {
      setMessages((list) => list.filter((m) => m.id !== pending));
      toast.add({ title: result.error.code === "CONFLICT" ? text.stale : text.failed, type: "error" });
      return;
    }
    setMessages((list) => [...list.filter((m) => m.id !== pending), ...(result.data.member ? [result.data.member] : []), result.data.bot]);
  }

  function send(event: React.FormEvent) {
    event.preventDefault();
    const value = draft.trim();
    if (!value || busy) return;
    const pending = `pending-${Date.now()}`;
    setDraft("");
    setMessages((list) => [...list, { id: pending, at: new Date().toISOString(), payload: { author: "member", text: value } }]);
    start(async () => settle(await sendMessage(value), pending));
  }

  return (
    <div className={cn("flex min-h-0 flex-col gap-3", className)}>
      <div className="flex items-center gap-2">
        <h1 className="text-lg font-semibold">{text.title}</h1>
        <Badge variant="secondary">{text.beta}</Badge>
      </div>
      <div role="log" aria-live="polite" aria-label={text.title} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-xl border p-3">
        {messages.length === 0 && <EmptyState icon={<MessageCircleIcon />} caption={text.empty} />}
        {messages.map((message) => {
          const mine = message.payload.author === "member";
          return (
            <div key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] rounded-xl px-3 py-2 text-sm", mine ? "bg-primary text-primary-foreground" : "bg-muted")}>
                {message.payload.author === "member" ? (
                  <p className="whitespace-pre-wrap break-words">{message.payload.text}</p>
                ) : (
                  <BotLine
                    reply={message.payload.reply}
                    text={text}
                    format={format}
                    live={message.id === lastId}
                    undone={message.payload.reply.kind === "saved" && undone.has(message.payload.reply.appId)}
                    busy={busy}
                    onPick={(appId) => start(async () => settle(await pickOption({ messageId: message.id, appId })))}
                    onUndo={() => start(async () => settle(await undoSave(message.id)))}
                  />
                )}
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={text.placeholder}
          aria-label={text.placeholder}
          maxLength={500}
          autoComplete="off"
          enterKeyHint="send"
          className="h-11 md:h-9"
        />
        <Button type="submit" disabled={busy || !draft.trim()} aria-label={text.send} className="h-11 md:h-9">
          <SendIcon />
          <span className="hidden sm:inline">{text.send}</span>
        </Button>
      </form>
    </div>
  );
}

function BotLine(props: { reply: BotReply; text: ChatText; format: NumberFormat; live: boolean; undone: boolean; busy: boolean; onPick: (appId: string) => void; onUndo: () => void }) {
  return <ReplyView reply={props.reply} t={props.text} format={props.format} live={props.live} undone={props.undone} busy={props.busy} onPick={props.onPick} onUndo={props.onUndo} />;
}
