"use client";

import { createContext, use, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpIcon, ClipboardCheckIcon, SparklesIcon } from "lucide-react";
import { AssistantRuntimeProvider, AuiIf, ComposerPrimitive, MessagePrimitive, ThreadPrimitive, useAui, useAuiState, useExternalStoreRuntime, type ThreadMessageLike } from "@assistant-ui/react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { PRIME_MODEL, savedChanges, undoneIds, type BotReply } from "@/features/assistant/client";
import type { ActionResult } from "@/lib/action-result";
import type { NumberFormat } from "@/lib/money";
import { MODEL_COOKIE } from "./chat.model-cookie";
import { TelegramLink } from "./chat-telegram";
import { ChatExport } from "./chat-export";
import { correctSave, pickOption, sendMessage, undoSave } from "./chat.actions";
import { timeLabel } from "./chat.days";
import type { ChatMessage } from "./chat.store";
import { ReplyView, type ChatText, type Choices } from "./chat-reply";
import { EXAMPLES } from "./chat-panel-parts";
import { ModelSlot, QuickMenu, VoiceButton } from "./chat-controls";

// The chat on assistant-ui's primitives (installed 2026-12-18, docs/13-INTEGRATIONS.md §9b): the same bot as chat-panel.tsx.
// Every line still goes through `sendMessage`, so the dictionary, the models, the rules of docs/07-AI-FALLBACK.md and the
// delete confirmation are untouched; only the thread, the composer and the scrolling are the library's. A bot reply is one
// assistant message whose `custom` data carries the `BotReply`, and the message component draws it with `ReplyView`, the
// way a tool UI would. Not carried over yet (chat-panel.tsx keeps them): the day separators and the date jump.

type Answer = ActionResult<{ member?: ChatMessage; bot: ChatMessage }>;

interface Props {
  initial: ChatMessage[];
  text: ChatText;
  format: NumberFormat;
  timeZone: string;
  intlLocale: string;
  reviewHref: string | null;
  canExport: boolean;
  choices: Choices;
  models: { id: string; label: string; featured?: boolean }[];
  model: string;
  telegram: { linked: boolean } | null;
  className?: string;
}

/** What a message component needs from the thread: the facts and the handlers of the old panel. */
interface ThreadContext {
  text: ChatText;
  format: NumberFormat;
  timeZone: string;
  intlLocale: string;
  choices: Choices;
  lastId: string | undefined;
  busy: boolean;
  undone: Set<string>;
  changes: Map<string, { account?: string; category?: string }>;
  pick: (messageId: string, appId: string) => void;
  undo: (messageId: string) => void;
  correct: (messageId: string, field: "account" | "category", appId: string) => void;
  ask: (line: string) => void;
}
const Thread = createContext<ThreadContext | null>(null);
const useThread = () => {
  const value = use(Thread);
  if (!value) throw new Error("ChatThread is missing");
  return value;
};

/** One stored message as the library sees it: a member's line is text, a bot reply is data the message component draws. */
function convert(message: ChatMessage): ThreadMessageLike {
  if (message.payload.author === "member") {
    return { id: message.id, role: "user", createdAt: new Date(message.at), content: [{ type: "text", text: message.payload.text }] };
  }
  return { id: message.id, role: "assistant", createdAt: new Date(message.at), content: [{ type: "text", text: message.payload.reply.kind }], metadata: { custom: { reply: message.payload.reply, at: message.at } } };
}

export function ChatThread(props: Props) {
  const { initial, text, format, timeZone, intlLocale, reviewHref, canExport, choices, models, model: initialModel, telegram, className } = props;
  const [model, setModel] = useState(initialModel);
  const [messages, setMessages] = useState(initial);
  const [busy, start] = useTransition();
  const [sending, setSending] = useState(false);

  const replies = messages.flatMap((m) => (m.payload.author === "bot" ? [m.payload.reply] : []));

  function settle(result: Answer, pending?: string) {
    if (!result.ok) {
      setMessages((list) => list.filter((m) => m.id !== pending));
      toast.add({ title: result.error.code === "CONFLICT" ? text.stale : text.failed, type: "error" });
      return;
    }
    setMessages((list) => [...list.filter((m) => m.id !== pending), ...(result.data.member ? [result.data.member] : []), result.data.bot]);
  }

  async function submit(line: string) {
    const clean = line.trim();
    if (!clean) return;
    const pending = `pending-${Date.now()}`;
    setMessages((list) => [...list, { id: pending, at: new Date().toISOString(), payload: { author: "member", text: clean } }]);
    setSending(true);
    try {
      settle(await sendMessage(clean, model), pending);
    } finally {
      setSending(false);
    }
  }

  const runtime = useExternalStoreRuntime({
    messages,
    convertMessage: convert,
    isRunning: sending,
    onNew: async (message) => {
      const part = message.content[0];
      if (part?.type === "text") await submit(part.text);
    },
  });

  const context: ThreadContext = {
    text,
    format,
    timeZone,
    intlLocale,
    choices,
    lastId: messages.at(-1)?.id,
    busy: busy || sending,
    undone: undoneIds(replies),
    changes: savedChanges(replies),
    pick: (messageId, appId) => start(async () => settle(await pickOption({ messageId, appId }))),
    undo: (messageId) => start(async () => settle(await undoSave(messageId))),
    correct: (messageId, field, appId) => start(async () => settle(await correctSave({ messageId, field, appId }))),
    ask: (line) => void submit(line),
  };

  function pickModel(id: string) {
    setModel(id);
    document.cookie = `${MODEL_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Thread value={context}>
        <ThreadPrimitive.Root className={cn("flex min-h-0 flex-col", className)}>
          <div className="flex shrink-0 items-center gap-2 border-b px-4 py-2.5">
            <SparklesIcon className="size-4 text-primary" aria-hidden />
            <h1 className="text-base font-semibold">{text.title}</h1>
            <Badge variant="secondary">{text.beta}</Badge>
            <div className="ml-auto flex items-center gap-1">
              {telegram && <TelegramLink linked={telegram.linked} text={text} />}
              {canExport && <ChatExport text={text} />}
              {reviewHref && (
                <Link href={reviewHref} aria-label={text.review.open} className={buttonVariants({ variant: "ghost", size: "icon" })}>
                  <ClipboardCheckIcon aria-hidden />
                </Link>
              )}
            </div>
          </div>
          <ThreadPrimitive.Viewport autoScroll role="log" aria-live="polite" aria-label={text.title} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6">
              <AuiIf condition={(s) => s.thread.isEmpty}>
                <Empty />
              </AuiIf>
              <ThreadPrimitive.Messages>{({ message }) => (message.role === "user" ? <UserMessage /> : <BotMessage />)}</ThreadPrimitive.Messages>
              <AuiIf condition={(s) => s.thread.isRunning}>
                <Typing model={model === PRIME_MODEL ? null : (models.find((m) => m.id === model)?.label ?? null)} />
              </AuiIf>
            </div>
          </ThreadPrimitive.Viewport>
          <Composer models={models} model={model} onModel={pickModel} />
        </ThreadPrimitive.Root>
      </Thread>
    </AssistantRuntimeProvider>
  );
}

function Empty() {
  const { text, ask, busy } = useThread();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <SparklesIcon className="size-6" aria-hidden />
      </span>
      <p className="max-w-md text-sm text-muted-foreground">{text.description}</p>
      <p className="text-sm font-medium">{text.tryTitle}</p>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={text.tryTitle}>
        {EXAMPLES.map((example) => (
          <Button key={example} type="button" variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => ask(example)}>
            {example}
          </Button>
        ))}
      </div>
    </div>
  );
}

function Time({ at }: { at: Date | string }) {
  const { timeZone, intlLocale } = useThread();
  return <span className="px-1 text-xs text-muted-foreground tabular-nums">{timeLabel(typeof at === "string" ? at : at.toISOString(), timeZone, intlLocale)}</span>;
}

function UserMessage() {
  const at = useAuiState((s) => s.message.createdAt);
  return (
    <MessagePrimitive.Root className="flex flex-col items-end">
      <Bubble variant="muted" align="end" className="max-w-[85%]">
        <BubbleContent className="rounded-2xl px-4 py-2.5 text-[0.9375rem] whitespace-pre-wrap">
          <MessagePrimitive.Parts />
        </BubbleContent>
      </Bubble>
      {at && <Time at={at} />}
    </MessagePrimitive.Root>
  );
}

/** A bot line: the reply the library carries in `custom`, drawn by the same view as the old panel. */
function BotMessage() {
  const { text, format, choices, lastId, busy, undone, changes, pick, undo, correct, ask } = useThread();
  const id = useAuiState((s) => s.message.id);
  const custom = useAuiState((s) => s.message.metadata?.custom) as { reply?: BotReply; at?: string } | undefined;
  const reply = custom?.reply;
  if (!reply) return null;
  const isUndone = (reply.kind === "saved" && undone.has(reply.appId)) || (reply.kind === "savedMany" && reply.items.every((item) => undone.has(item.appId)));
  return (
    <MessagePrimitive.Root className="flex items-start gap-3">
      <span className="mt-0.5 flex size-7 min-w-7 items-center justify-center rounded-full bg-primary/10 text-primary">
        <SparklesIcon className="size-4" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="text-[0.9375rem]">
          <ReplyView
            reply={reply}
            t={text}
            format={format}
            live={id === lastId}
            undone={isUndone}
            busy={busy}
            onPick={(appId) => pick(id, appId)}
            onUndo={() => undo(id)}
            choices={choices}
            changes={reply.kind === "saved" ? changes.get(reply.appId) : undefined}
            onCorrect={(field, appId) => correct(id, field, appId)}
          />
        </div>
        {reply.kind === "unknown" && id === lastId && (
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={text.tryTitle}>
            {EXAMPLES.map((example) => (
              <Button key={example} type="button" variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => ask(example)}>
                {example}
              </Button>
            ))}
          </div>
        )}
        {custom?.at && <Time at={custom.at} />}
      </div>
    </MessagePrimitive.Root>
  );
}

function Typing({ model }: { model: string | null }) {
  const { text } = useThread();
  return (
    <div role="status" aria-label={text.title} className="flex items-center gap-3">
      <span className="flex size-7 min-w-7 items-center justify-center rounded-full bg-primary/10 text-primary">
        <SparklesIcon className="size-4 animate-pulse" aria-hidden />
      </span>
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="flex gap-1" aria-hidden>
          <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.3s]" />
          <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.15s]" />
          <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60" />
        </span>
        {model ? text.progress.asking.replace("{model}", model) : text.progress.reading}
      </span>
    </div>
  );
}

function Composer({ models, model, onModel }: { models: Props["models"]; model: string; onModel: (id: string) => void }) {
  const { text, intlLocale, busy } = useThread();
  const aui = useAui();
  const draft = useAuiState((s) => s.composer.text);
  const add = (extra: string) => aui.composer().setText((draft ? `${draft} ${extra}` : extra).slice(0, 500));
  return (
    <ComposerPrimitive.Root className="shrink-0 px-4 pt-2 pb-6 md:pb-4">
      <div className="mx-auto flex w-full max-w-3xl flex-col rounded-3xl border bg-card p-2 shadow-sm focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
        <ComposerPrimitive.Input
          rows={1}
          maxRows={6}
          placeholder={text.placeholder}
          aria-label={text.placeholder}
          maxLength={500}
          enterKeyHint="send"
          className="max-h-40 min-h-10 w-full resize-none bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted-foreground md:text-sm"
        />
        <div className="flex items-center gap-2">
          <QuickMenu text={text} onPick={add} />
          <ModelSlot models={models} model={model} text={text} onChange={onModel} />
          <div className="flex-1" />
          <VoiceButton text={text} lang={intlLocale} onText={add} />
          <ComposerPrimitive.Send asChild>
            <Button type="submit" size="icon" disabled={busy || !draft.trim()} aria-label={text.send} className="size-12 shrink-0 rounded-full md:size-10">
              <ArrowUpIcon />
            </Button>
          </ComposerPrimitive.Send>
        </div>
      </div>
    </ComposerPrimitive.Root>
  );
}
