"use client";

import { createContext, use, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDownIcon, TerminalIcon, ArrowUpIcon, CalendarDaysIcon, CheckIcon, ChevronDownIcon, ClipboardCheckIcon, CoffeeIcon, CopyIcon, PiggyBankIcon, ReceiptIcon, SparklesIcon, WalletIcon } from "lucide-react";
import { AssistantRuntimeProvider, AuiIf, ComposerPrimitive, MessagePrimitive, ThreadPrimitive, useAui, useAuiState, useExternalStoreRuntime, type ThreadMessageLike, type ToolCallMessagePartComponent } from "@assistant-ui/react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { CONFIDENCE_MIN, PRIME_MODEL, PRIME_MODEL_LABEL, savedChanges, undoneIds, type BotReply } from "@/features/assistant/client";
import type { ActionResult } from "@/lib/action-result";
import type { NumberFormat } from "@/lib/money";
import { MODEL_COOKIE } from "./chat.model-cookie";
import { TelegramLink } from "./chat-telegram";
import { ChatExport } from "./chat-export";
import { chatFrom, correctSave, pickOption, sendMessage, undoSave } from "./chat.actions";
import { dayKey, dayLabel, previousDay, timeLabel } from "./chat.days";
import { DayJump } from "./chat-calendar";
import type { BotMeta, ChatMessage } from "./chat.store";
import { ReplyView, type ChatText, type Choices } from "./chat-reply";
import { EXAMPLES } from "./chat-panel-parts";
import { ModelSlot, QuickMenu, VoiceButton } from "./chat-controls";

// The chat on assistant-ui's primitives (installed 2026-12-18, docs/13-INTEGRATIONS.md §9b): the same bot as chat-panel.tsx.
// Every line still goes through `sendMessage`, so the dictionary, the models, the rules of docs/07-AI-FALLBACK.md and the
// delete confirmation are untouched; only the thread, the composer and the scrolling are the library's. A bot reply is one
// assistant message whose `custom` data carries the `BotReply`, and the message component draws it with `ReplyView`, the
// way a tool UI would: each reply is a tool-call part (its name the reply's kind, its result the reply) that the Parts
// fallback below draws as a card, the way assistant-ui draws any tool. The day separators, the date jump, the way back to the latest and the timed progress labels of
// chat-panel.tsx are here too; the library adds the jump to the bottom.

type Answer = ActionResult<{ member?: ChatMessage; bot: ChatMessage }>;

interface Props {
  initial: ChatMessage[];
  text: ChatText;
  format: NumberFormat;
  timeZone: string;
  intlLocale: string;
  today: string;
  reviewHref: string | null;
  canExport: boolean;
  choices: Choices;
  models: { id: string; label: string; featured?: boolean }[];
  model: string;
  telegram: { linked: boolean } | null;
  /** Another member's chat, for a Developer: no composer, no taps (chat.room.ts). */
  readOnly?: { who: string };
  className?: string;
}

/** What a message component needs from the thread: the facts and the handlers of the old panel. */
interface ThreadContext {
  text: ChatText;
  format: NumberFormat;
  timeZone: string;
  intlLocale: string;
  choices: Choices;
  dayStarts: Set<string>;
  dayName: (day: string) => string;
  jump: (day: string) => void;
  today: string;
  detached: boolean;
  lastId: string | undefined;
  busy: boolean;
  undone: Set<string>;
  changes: Map<string, { account?: string; category?: string }>;
  pick: (messageId: string, appId: string) => void;
  undo: (messageId: string) => void;
  correct: (messageId: string, field: "account" | "category", appId: string) => void;
  ask: (line: string, ai?: boolean) => void;
  /** The member's line a bot message answers. */
  lineBefore: (id: string) => string | null;
  /** A model the "ask AI" button can use, or null when none is set up. */
  aiModel: string | null;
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
  const reply = message.payload.reply;
  return {
    id: message.id,
    role: "assistant",
    createdAt: new Date(message.at),
    content: [{ type: "tool-call", toolCallId: message.id, toolName: reply.kind === "answer" ? reply.tool : reply.kind, args: {}, result: reply }],
    metadata: { custom: { at: message.at, meta: message.payload.meta } },
  };
}

export function ChatThread(props: Props) {
  const { initial, text, format, timeZone, intlLocale, today, reviewHref, canExport, choices, models, model: initialModel, telegram, readOnly, className } = props;
  const [model, setModel] = useState(initialModel);
  const [messages, setMessages] = useState(initial);
  const [busy, start] = useTransition();
  const [sending, setSending] = useState(false);
  // true while the log shows a slice from an older day (after a date jump) and not the latest messages
  const [detached, setDetached] = useState(false);
  const [jumpTo, setJumpTo] = useState<string | null>(null);

  // after a slice from an older day replaces the log, bring that day to the top
  useEffect(() => {
    if (!jumpTo) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(`day-${jumpTo}`)?.scrollIntoView({ block: "start" });
      setJumpTo(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [jumpTo]);

  const replies = messages.flatMap((m) => (m.payload.author === "bot" ? [m.payload.reply] : []));

  function settle(result: Answer, pending?: string) {
    if (!result.ok) {
      setMessages((list) => list.filter((m) => m.id !== pending));
      toast.add({ title: result.error.code === "CONFLICT" ? text.stale : text.failed, type: "error" });
      return;
    }
    setMessages((list) => [...list.filter((m) => m.id !== pending), ...(result.data.member ? [result.data.member] : []), result.data.bot]);
  }

  const aiModel = model !== PRIME_MODEL ? model : (models.find((m) => m.featured)?.id ?? models[0]?.id ?? null);
  const yesterday = previousDay(today);
  const dayName = (day: string) => (day === today ? text.today : day === yesterday ? text.yesterday : dayLabel(day, intlLocale));
  const dayStarts = new Set(messages.filter((m, i) => i === 0 || dayKey(m.at, timeZone) !== dayKey(messages[i - 1]!.at, timeZone)).map((m) => m.id));

  async function latest() {
    const result = await chatFrom();
    if (result.ok) {
      setMessages(result.data.messages);
      setDetached(false);
    }
    return result.ok;
  }

  function jump(day: string) {
    const here = document.getElementById(`day-${day}`);
    if (here) {
      here.scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }
    start(async () => {
      const result = await chatFrom(day);
      if (!result.ok) {
        toast.add({ title: text.failed, type: "error" });
        return;
      }
      setMessages(result.data.messages);
      setDetached(true);
      setJumpTo(day);
    });
  }

  async function submit(line: string, ai = false) {
    const clean = line.trim();
    if (!clean) return;
    // a message always goes to the end of the conversation, so leave an older slice first
    if (detached && !(await latest())) {
      toast.add({ title: text.failed, type: "error" });
      return;
    }
    const pending = `pending-${Date.now()}`;
    setMessages((list) => [...list, { id: pending, at: new Date().toISOString(), payload: { author: "member", text: clean } }]);
    setSending(true);
    try {
      settle(await sendMessage(clean, ai && model === PRIME_MODEL ? (aiModel ?? model) : model, ai), pending);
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
    dayStarts,
    dayName,
    jump,
    today,
    detached,
    lastId: messages.at(-1)?.id,
    busy: busy || sending || readOnly !== undefined,
    undone: undoneIds(replies),
    changes: savedChanges(replies),
    pick: (messageId, appId) => start(async () => settle(await pickOption({ messageId, appId }))),
    undo: (messageId) => start(async () => settle(await undoSave(messageId))),
    correct: (messageId, field, appId) => start(async () => settle(await correctSave({ messageId, field, appId }))),
    ask: (line, ai) => void submit(line, ai),
    aiModel: readOnly ? null : aiModel,
    lineBefore: (id) => {
      const at = messages.findIndex((m) => m.id === id);
      const before = messages.slice(0, Math.max(at, 0)).findLast((m) => m.payload.author === "member");
      return before?.payload.author === "member" ? before.payload.text : null;
    },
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
            {!readOnly && <ModelBadge models={models} model={model} />}
            <div className="ml-auto flex items-center gap-1">
              <DayJump
                today={today}
                intlLocale={intlLocale}
                text={text}
                onPick={jump}
                trigger={
                  <Button type="button" variant="ghost" size="icon" aria-label={text.jump}>
                    <CalendarDaysIcon aria-hidden />
                  </Button>
                }
              />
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
                {readOnly ? <p className="py-8 text-center text-sm text-muted-foreground">{text.readOnlyEmpty}</p> : <Empty />}
              </AuiIf>
              <ThreadPrimitive.Messages>{({ message }) => (message.role === "user" ? <UserMessage /> : <BotMessage />)}</ThreadPrimitive.Messages>
              <AuiIf condition={(s) => s.thread.isRunning}>
                <Typing model={model === PRIME_MODEL ? null : (models.find((m) => m.id === model)?.label ?? null)} />
              </AuiIf>
            </div>
            <ThreadPrimitive.ViewportFooter className="pointer-events-none sticky bottom-2 flex justify-center">
              <ThreadPrimitive.ScrollToBottom asChild>
                <Button type="button" variant="secondary" size="icon" aria-label={text.latest} className="pointer-events-auto rounded-full shadow disabled:hidden">
                  <ArrowDownIcon />
                </Button>
              </ThreadPrimitive.ScrollToBottom>
            </ThreadPrimitive.ViewportFooter>
          </ThreadPrimitive.Viewport>
          {detached && (
            <div className="flex shrink-0 justify-center pb-1">
              <Button type="button" variant="secondary" size="sm" className="rounded-full" disabled={busy} onClick={() => start(async () => void (await latest()))}>
                {text.latest}
              </Button>
            </div>
          )}
          {readOnly ? (
            <p className="shrink-0 border-t bg-muted/50 px-4 py-3 text-center text-sm text-muted-foreground">{text.readOnly.replace("{name}", readOnly.who)}</p>
          ) : (
            <Composer models={models} model={model} onModel={pickModel} />
          )}
        </ThreadPrimitive.Root>
      </Thread>
    </AssistantRuntimeProvider>
  );
}

/** Which model the next message goes to ("Prime" is the dictionary alone). */
function ModelBadge({ models, model }: { models: Props["models"]; model: string }) {
  const label = model === PRIME_MODEL ? null : (models.find((m) => m.id === model)?.label ?? null);
  return label ? <span className="hidden max-w-40 truncate rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary sm:inline">{label}</span> : null;
}

/** The first screen: a greeting and a few things to try, each a card with its own icon (Hick: four, not a wall). */
const START = [
  { line: "saldo", icon: WalletIcon, key: "balance" },
  { line: "sisa budget", icon: PiggyBankIcon, key: "budget" },
  { line: "tagihan", icon: ReceiptIcon, key: "bills" },
  { line: "kopi 25rb cash", icon: CoffeeIcon, key: "add" },
] as const;

function Empty() {
  const { text, ask, busy } = useThread();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-8 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <SparklesIcon className="size-7" aria-hidden />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">{text.title}</h2>
        <p className="max-w-md text-sm text-muted-foreground">{text.description}</p>
      </div>
      <div className="grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label={text.tryTitle}>
        {START.map(({ line, icon: Icon, key }) => (
          <button
            key={line}
            type="button"
            disabled={busy}
            onClick={() => ask(line)}
            className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-left text-sm outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-4" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{text.start[key]}</span>
              <span className="truncate text-xs text-muted-foreground">“{line}”</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Time({ at }: { at: Date | string }) {
  const { timeZone, intlLocale } = useThread();
  return <span className="px-1 text-xs text-muted-foreground tabular-nums">{timeLabel(typeof at === "string" ? at : at.toISOString(), timeZone, intlLocale)}</span>;
}

/** The day's separator above its first message; it opens the date jump. */
function DaySeparator({ id, at }: { id: string; at: Date | string }) {
  const { dayStarts, dayName, jump, today, intlLocale, text, timeZone } = useThread();
  if (!dayStarts.has(id)) return null;
  const day = dayKey(typeof at === "string" ? at : at.toISOString(), timeZone);
  return (
    <div id={`day-${day}`} className="flex scroll-mt-2 justify-center pb-4">
      <DayJump
        today={today}
        intlLocale={intlLocale}
        text={text}
        onPick={jump}
        trigger={
          <button type="button" aria-label={`${dayName(day)}. ${text.jump}`} className="cursor-pointer rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground">
            {dayName(day)}
          </button>
        }
      />
    </div>
  );
}

function UserMessage() {
  const at = useAuiState((s) => s.message.createdAt);
  const id = useAuiState((s) => s.message.id);
  return (
    <>
    {at && <DaySeparator id={id} at={at} />}
    <MessagePrimitive.Root data-chat-message="user" className="flex flex-col items-end">
      <div className="max-w-[85%] rounded-3xl bg-muted px-5 py-2.5 text-[0.9375rem] wrap-break-word whitespace-pre-wrap text-foreground">
        <MessagePrimitive.Parts />
      </div>
      {at && <Time at={at} />}
    </MessagePrimitive.Root>
    </>
  );
}

/** Replies that carry data are drawn as a card; a plain sentence stays plain text. */
const CARD = new Set<BotReply["kind"]>(["answer", "answers", "saved", "savedMany", "todoSaved", "ask", "confirmDelete", "revised", "undone", "corrected"]);

/** The part of a bot message: the reply (the tool call's result) drawn by the same view as the old panel. */
const ReplyCard: ToolCallMessagePartComponent = ({ result }) => {
  const { text, format, choices, lastId, busy, detached, undone, changes, pick, undo, correct } = useThread();
  const id = useAuiState((s) => s.message.id);
  const reply = result as BotReply | undefined;
  if (!reply) return null;
  const isUndone = (reply.kind === "saved" && undone.has(reply.appId)) || (reply.kind === "savedMany" && reply.items.every((item) => undone.has(item.appId)));
  const view = (
    <ReplyView
      reply={reply}
      t={text}
      format={format}
      live={id === lastId}
      undone={isUndone}
      busy={busy || detached}
      onPick={(appId) => pick(id, appId)}
      onUndo={() => undo(id)}
      choices={choices}
      changes={reply.kind === "saved" ? changes.get(reply.appId) : undefined}
      onCorrect={(field, appId) => correct(id, field, appId)}
    />
  );
  return CARD.has(reply.kind) ? <div className="rounded-2xl border bg-card p-3 shadow-xs">{view}</div> : view;
};

function BotMessage() {
  const { text, lastId, busy, ask, aiModel, lineBefore } = useThread();
  const id = useAuiState((s) => s.message.id);
  const reply = useAuiState((s) => {
    const part = s.message.content[0];
    return part?.type === "tool-call" ? (part.result as BotReply | undefined) : undefined;
  });
  const custom = useAuiState((s) => s.message.metadata?.custom) as { at?: string; meta?: BotMeta } | undefined;
  const at = custom?.at;
  const body = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  if (!reply) return null;
  const meta = custom?.meta;
  // not for a reply that saved or changed something: asking again would record it twice
  const line = lineBefore(id);
  const canAi = id === lastId && !meta?.model && aiModel !== null && line !== null && ["answer", "answers", "unknown", "smalltalk", "text", "error"].includes(reply.kind);
  const percent = meta?.confidence;
  const via = meta?.model
    ? percent !== undefined
      ? text.via.model.replace("{model}", meta.model).replace("{prime}", PRIME_MODEL_LABEL).replace("{percent}", String(percent))
      : text.via.modelOnly.replace("{model}", meta.model)
    : percent !== undefined
      ? text.via.dictionary.replace("{prime}", PRIME_MODEL_LABEL).replace("{percent}", String(percent))
      : null;
  const copy = () => {
    const value = body.current?.innerText.trim();
    if (!value) return;
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <>
    {at && <DaySeparator id={id} at={at} />}
    <MessagePrimitive.Root data-chat-message="bot" className="group/message flex flex-col">
      <div className="flex min-w-0 flex-col gap-1">
        <div ref={body} className="px-2 text-[0.9375rem] leading-relaxed wrap-break-word">
          <MessagePrimitive.Parts components={{ tools: { Fallback: ReplyCard } }} />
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
        <div className="flex items-center gap-1">
          {at && <Time at={at} />}
          {via && (
            <details className="group/steps relative">
              <summary className={cn("flex cursor-pointer list-none items-center gap-1 rounded-full px-2 py-0.5 text-xs outline-none select-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden", meta?.model ? "bg-primary/10 text-primary" : percent !== undefined && percent < CONFIDENCE_MIN ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-muted text-muted-foreground")}>
                {via}
                <ChevronDownIcon className="size-3 transition-transform group-open/steps:rotate-180" aria-hidden />
              </summary>
              <div className="absolute bottom-full left-0 z-10 mb-1 w-64 rounded-xl border bg-popover p-3 text-xs text-popover-foreground shadow-float">
                <p className="mb-2 font-medium">{text.via.steps.title}</p>
                <ul className="flex flex-col gap-1">
                  {(meta?.steps ?? []).map((step) => (
                    <li key={step.k} className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">{text.via.steps[step.k]}</span>
                      <span className={cn("tabular-nums", step.points < step.max && "text-amber-700 dark:text-amber-300")}>
                        {step.max === 0 ? step.points : `${step.points}/${step.max}`}
                      </span>
                    </li>
                  ))}
                  {percent !== undefined && (
                    <li className="mt-1 flex items-center justify-between gap-3 border-t pt-1 font-medium">
                      <span>{text.via.steps.total}</span>
                      <span className="tabular-nums">{percent}%</span>
                    </li>
                  )}
                </ul>
                {meta?.shape && (
                  <p className="mt-2 flex items-center justify-between gap-3 text-muted-foreground">
                    <span>{text.via.steps.shapeLine}</span>
                    <span className="font-mono text-popover-foreground">{meta.shape}</span>
                  </p>
                )}
                {meta?.model && <p className="mt-2 text-muted-foreground">{text.via.steps.model.replace("{model}", meta.model)}</p>}
              </div>
            </details>
          )}
          {meta?.tools && meta.tools.length > 0 && (
            <details className="group/tools relative">
              <summary className="flex cursor-pointer list-none items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground outline-none select-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <TerminalIcon className="size-3" aria-hidden />
                {text.via.tools.replace("{count}", String(meta.tools.length))}
                <ChevronDownIcon className="size-3 transition-transform group-open/tools:rotate-180" aria-hidden />
              </summary>
              <div className="absolute bottom-full left-0 z-10 mb-1 w-72 max-w-[85vw] rounded-xl border bg-popover p-3 text-xs text-popover-foreground shadow-float">
                <p className="mb-2 font-medium">{text.via.toolsTitle}</p>
                <ul className="flex flex-col gap-2 font-mono">
                  {meta.tools.map((call, i) => {
                    const args = Object.entries(call.input ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== "");
                    return (
                      <li key={`${call.tool}-${i}`} className="rounded-lg bg-muted px-2 py-1.5">
                        <span className="text-primary">{call.tool}</span>
                        <span className="text-muted-foreground">(</span>
                        {args.length === 0 ? <span className="text-muted-foreground">{text.via.noInput}</span> : args.map(([k, v], j) => (
                          <span key={k}>
                            {j > 0 && <span className="text-muted-foreground">, </span>}
                            {k}: <span className="break-all">{typeof v === "string" ? `"${v}"` : JSON.stringify(v)}</span>
                          </span>
                        ))}
                        <span className="text-muted-foreground">)</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </details>
          )}
          {canAi && (
            <Button type="button" variant="link" size="xs" className="h-auto px-1" disabled={busy} title={text.askAiHint} onClick={() => ask(line, true)}>
              <SparklesIcon aria-hidden />
              {text.askAi}
            </Button>
          )}
          <Button type="button" variant="ghost" size="icon-xs" aria-label={copied ? text.copied : text.copy} title={copied ? text.copied : text.copy} onClick={copy}>
            {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
          </Button>
        </div>
      </div>
    </MessagePrimitive.Root>
    </>
  );
}

function Typing({ model }: { model: string | null }) {
  const { text } = useThread();
  // timed labels, not real stages (the reply is one round trip): reading, checking, the model, still working
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timers = [setTimeout(() => setStep(1), 1200), setTimeout(() => setStep(2), 2500), setTimeout(() => setStep(3), 6000)];
    return () => timers.forEach(clearTimeout);
  }, []);
  const label = step >= 3 ? text.progress.still : step === 2 && model ? text.progress.asking.replace("{model}", model) : step >= 1 ? text.progress.checking : text.progress.reading;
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
        <span key={label} className="animate-in fade-in">{label}</span>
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
      <p className="mx-auto mt-1.5 hidden w-full max-w-3xl px-3 text-xs text-muted-foreground md:block">{text.hint}</p>
    </ComposerPrimitive.Root>
  );
}
