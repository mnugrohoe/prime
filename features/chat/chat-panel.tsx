"use client";

import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpIcon, CalendarDaysIcon, CheckIcon, ChevronDownIcon, ClipboardCheckIcon, SparklesIcon } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Message, MessageAvatar, MessageContent } from "@/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
} from "@/components/ui/message-scroller";
import { toast } from "@/components/ui/toast";
import { savedChanges, undoneIds, type BotReply } from "@/features/assistant/client";
import type { ActionResult } from "@/lib/action-result";
import type { NumberFormat } from "@/lib/money";
import { MODEL_COOKIE } from "./chat.model-cookie";
import { TelegramLink } from "./chat-telegram";
import { chatFrom, correctSave, pickOption, sendMessage, undoSave } from "./chat.actions";
import { dayKey, dayLabel, previousDay, timeLabel } from "./chat.days";
import type { ChatMessage } from "./chat.store";
import { DayJump } from "./chat-calendar";
import { ReplyView, type ChatText, type Choices } from "./chat-reply";

// The conversation (C5, a beta for Developers), laid out like Claude's chat with WhatsApp's timing: the member's
// lines as soft bubbles on the right, the bot's as plain text with a small mark, each with its time, a
// separator per day that opens the date jump (a calendar with a dot on days that have chat), and example
// questions to start from. A sent message shows at once; the bot's reply joins when the action answers.
// Phone and desktop differ only in the frame around it (chat.phone.tsx, chat.desktop.tsx).

type Answer = ActionResult<{ member?: ChatMessage; bot: ChatMessage }>;

/** Questions the bot reads today; the same in every language, as the dictionary reads Indonesian and English. */
const EXAMPLES = ["kopi 25rb cash", "saldo", "sisa budget", "tagihan", "todo: beli galon"];

interface Props {
  initial: ChatMessage[];
  text: ChatText;
  format: NumberFormat;
  timeZone: string;
  intlLocale: string;
  today: string;
  reviewHref: string;
  choices: Choices;
  /** The models the key can use and the one picked before ("off": the dictionary alone). */
  models: { id: string; label: string }[];
  model: string;
  /** Null when Telegram is not set up on this server; otherwise whether this member linked a chat. */
  telegram: { linked: boolean } | null;
  className?: string;
}

export function ChatPanel(props: Props) {
  return (
    <MessageScrollerProvider autoScroll>
      <Thread {...props} />
    </MessageScrollerProvider>
  );
}

function Thread({ initial, text, format, timeZone, intlLocale, today, reviewHref, choices, models, model: initialModel, telegram, className }: Props) {
  const [model, setModel] = useState(initialModel);
  const [messages, setMessages] = useState(initial);
  const [draft, setDraft] = useState("");
  const [busy, start] = useTransition();
  // true while the log shows a slice from an older day (after a date jump) and not the latest messages
  const [detached, setDetached] = useState(false);
  const [jumpTo, setJumpTo] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const sent = useRef(0);
  const scroller = useMessageScroller();

  // the composer grows with its text, up to its max height
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [draft]);

  // after a slice from an older day replaces the log, bring that day to the top
  useEffect(() => {
    if (!jumpTo) return;
    const frame = requestAnimationFrame(() => {
      scroller.scrollToMessage(`day-${jumpTo}`, { align: "start", behavior: "auto" });
      setJumpTo(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [jumpTo, scroller]);

  const replies = messages.flatMap((m) => (m.payload.author === "bot" ? [m.payload.reply] : []));
  const undone = undoneIds(replies);
  const changes = savedChanges(replies);
  const lastId = messages.at(-1)?.id;
  const yesterday = previousDay(today);
  const dayName = (day: string) => (day === today ? text.today : day === yesterday ? text.yesterday : dayLabel(day, intlLocale));

  function settle(result: Answer, pending?: string) {
    if (!result.ok) {
      setMessages((list) => list.filter((m) => m.id !== pending));
      toast.add({ title: result.error.code === "CONFLICT" ? text.stale : text.failed, type: "error" });
      return;
    }
    setMessages((list) => [...list.filter((m) => m.id !== pending), ...(result.data.member ? [result.data.member] : []), result.data.bot]);
  }

  async function latest() {
    const result = await chatFrom();
    if (result.ok) {
      setMessages(result.data.messages);
      setDetached(false);
    }
    return result.ok;
  }

  function submit(value: string) {
    const clean = value.trim();
    if (!clean || busy) return;
    sent.current += 1;
    const pending = `pending-${sent.current}`;
    setDraft("");
    start(async () => {
      // a message always goes to the end of the conversation, so leave an older slice first
      if (detached && !(await latest())) {
        setDraft(clean);
        toast.add({ title: text.failed, type: "error" });
        return;
      }
      setMessages((list) => [...list, { id: pending, at: new Date().toISOString(), payload: { author: "member", text: clean } }]);
      settle(await sendMessage(clean, model), pending);
    });
  }

  function pickModel(id: string) {
    setModel(id);
    document.cookie = `${MODEL_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=31536000; samesite=lax`;
  }

  function send(event: React.FormEvent) {
    event.preventDefault();
    submit(draft);
  }

  function onKey(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter writes a new line (not while an IME is composing)
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  function jump(day: string) {
    if (messages.some((m) => dayKey(m.at, timeZone) === day)) {
      scroller.scrollToMessage(`day-${day}`, { align: "start", behavior: "smooth" });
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

  function backToLatest() {
    start(async () => {
      if (await latest()) scroller.scrollToEnd({ behavior: "auto" });
    });
  }

  const jumpTrigger = (label: React.ReactNode, className: string, extra?: { "aria-label": string }) => (
    <button type="button" className={className} {...extra}>
      {label}
    </button>
  );
  const examples = (
    <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={text.tryTitle}>
      {EXAMPLES.map((example) => (
        <Button key={example} type="button" variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => submit(example)}>
          {example}
        </Button>
      ))}
    </div>
  );

  // the first message of each day carries that day's separator
  const dayStarts = new Set(messages.filter((m, i) => i === 0 || dayKey(m.at, timeZone) !== dayKey(messages[i - 1]!.at, timeZone)).map((m) => m.id));
  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex shrink-0 items-center gap-2 border-b px-4 py-2.5">
        <SparklesIcon className="size-4 text-primary" aria-hidden />
        <h1 className="text-base font-semibold">{text.title}</h1>
        <Badge variant="secondary">{text.beta}</Badge>
        <DayJump
          today={today}
          intlLocale={intlLocale}
          text={text}
          onPick={jump}
          trigger={
            <Button type="button" variant="ghost" size="icon" className="ml-auto" aria-label={text.jump}>
              <CalendarDaysIcon aria-hidden />
            </Button>
          }
        />
        {telegram && <TelegramLink linked={telegram.linked} text={text} />}
        <Link href={reviewHref} aria-label={text.review.open} className={buttonVariants({ variant: "ghost", size: "icon" })}>
          <ClipboardCheckIcon aria-hidden />
        </Link>
      </div>
      {/* shadcn's MessageScroller owns the scrolling (follows new messages, jump to latest); it spans the full width so
          its scrollbar sits at the screen edge, and the text stays in a centred column */}
      <MessageScroller role="log" aria-live="polite" aria-label={text.title}>
        <MessageScrollerViewport>
          <MessageScrollerContent className={cn("mx-auto w-full max-w-3xl gap-4 px-4 py-6", messages.length === 0 && "justify-center")}>
            {messages.length === 0 && (
              <div className="flex flex-col items-center gap-4 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <SparklesIcon className="size-6" aria-hidden />
                </span>
                <p className="max-w-md text-sm text-muted-foreground">{text.description}</p>
                <p className="text-sm font-medium">{text.tryTitle}</p>
                {examples}
              </div>
            )}
            {messages.map((message) => {
              const day = dayKey(message.at, timeZone);
              const separator = dayStarts.has(message.id);
              const time = <span className="px-1 text-[0.6875rem] text-muted-foreground tabular-nums">{timeLabel(message.at, timeZone, intlLocale)}</span>;
              return (
                <Fragment key={message.id}>
                  {separator && (
                    <MessageScrollerItem messageId={`day-${day}`} className="flex justify-center">
                      <DayJump
                        today={today}
                        intlLocale={intlLocale}
                        text={text}
                        onPick={jump}
                        trigger={jumpTrigger(dayName(day), "cursor-pointer rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground", { "aria-label": `${dayName(day)}. ${text.jump}` })}
                      />
                    </MessageScrollerItem>
                  )}
                  <MessageScrollerItem messageId={message.id} scrollAnchor={message.payload.author === "member"}>
                    {message.payload.author === "member" ? (
                      <Message align="end">
                        <MessageContent>
                          <Bubble variant="muted" align="end" className="max-w-[85%]">
                            <BubbleContent className="rounded-2xl px-4 py-2.5 text-[0.9375rem] whitespace-pre-wrap">{message.payload.text}</BubbleContent>
                          </Bubble>
                          <div className="flex justify-end">{time}</div>
                        </MessageContent>
                      </Message>
                    ) : (
                      <Message align="start" className="items-start gap-3">
                        <MessageAvatar className="mt-0.5 size-7 min-w-7 self-start bg-primary/10 text-primary">
                          <SparklesIcon className="size-4" aria-hidden />
                        </MessageAvatar>
                        <MessageContent className="gap-1">
                          <Bubble variant="ghost" className="max-w-full">
                            <BubbleContent className="text-[0.9375rem]">
                              <BotLine
                                reply={message.payload.reply}
                                text={text}
                                format={format}
                                live={message.id === lastId}
                                undone={(message.payload.reply.kind === "saved" && undone.has(message.payload.reply.appId)) || (message.payload.reply.kind === "savedMany" && message.payload.reply.items.every((item) => undone.has(item.appId)))}
                                busy={busy || detached}
                                onPick={(appId) => start(async () => settle(await pickOption({ messageId: message.id, appId })))}
                                onUndo={() => start(async () => settle(await undoSave(message.id)))}
                                choices={choices}
                                changes={message.payload.reply.kind === "saved" ? changes.get(message.payload.reply.appId) : undefined}
                                onCorrect={(field, appId) => start(async () => settle(await correctSave({ messageId: message.id, field, appId })))}
                              />
                            </BubbleContent>
                          </Bubble>
                          {/* a reply the bot could not read gets examples to start from */}
                          {message.payload.reply.kind === "unknown" && message.id === lastId && <div className="mt-2">{examples}</div>}
                          {time}
                        </MessageContent>
                      </Message>
                    )}
                  </MessageScrollerItem>
                </Fragment>
              );
            })}
            {busy && (
              <MessageScrollerItem messageId="typing">
                <Message align="start" className="items-center gap-3" role="status" aria-label={text.title}>
                  <MessageAvatar className="size-7 min-w-7 self-center bg-primary/10 text-primary">
                    <SparklesIcon className="size-4 animate-pulse" aria-hidden />
                  </MessageAvatar>
                  <Progress text={text} model={model === "off" ? null : (models.find((m) => m.id === model)?.label ?? null)} />
                </Message>
              </MessageScrollerItem>
            )}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
      {detached && (
        <div className="flex shrink-0 justify-center pb-1">
          <Button type="button" variant="secondary" size="sm" className="rounded-full" disabled={busy} onClick={backToLatest}>
            {text.latest}
          </Button>
        </div>
      )}
      <form onSubmit={send} className="shrink-0 px-4 pt-2 pb-3">
        <div className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-3xl border bg-card p-2 shadow-sm focus-within:ring-2 focus-within:ring-ring/40">
          {models.length > 0 && <ModelPicker models={models} value={model} text={text} onChange={pickModel} />}
          <textarea
            ref={field}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKey}
            rows={1}
            placeholder={text.placeholder}
            aria-label={text.placeholder}
            maxLength={500}
            autoComplete="off"
            enterKeyHint="send"
            className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted-foreground md:text-sm"
          />
          <Button type="submit" size="icon" disabled={busy || !draft.trim()} aria-label={text.send} className="size-10 shrink-0 rounded-full">
            <ArrowUpIcon />
          </Button>
        </div>
      </form>
    </div>
  );
}

/**
 * What the bot is doing while a reply is on its way, so a wait never looks stuck. The reply is one round trip, so these are
 * timed labels, not real stages: reading at once, checking the accounts after a moment, naming the model only when one is
 * picked, and a plain "still working" when it takes long. The dots stay for the eye; a screen reader hears the label.
 */
function Progress({ text, model }: { text: ChatText; model: string | null }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timers = [setTimeout(() => setStep(1), 1200), setTimeout(() => setStep(2), 2500), setTimeout(() => setStep(3), 6000)];
    return () => timers.forEach(clearTimeout);
  }, []);
  const label = step >= 3 ? text.progress.still : step === 2 && model ? text.progress.asking.replace("{model}", model) : step >= 1 ? text.progress.checking : text.progress.reading;
  return (
    <span className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
      <span className="flex gap-1" aria-hidden>
        <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.3s]" />
        <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.15s]" />
        <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60" />
      </span>
      <span key={label} className="animate-in fade-in">{label}</span>
    </span>
  );
}

/** Which model reads what the dictionary cannot, like the picker in Claude's box. "Dictionary only" is the default and costs nothing. */
function ModelPicker({ models, value, text, onChange }: { models: { id: string; label: string }[]; value: string; text: ChatText; onChange: (id: string) => void }) {
  const options = [{ id: "off", label: text.model.off }, ...models];
  const current = options.find((o) => o.id === value) ?? options[0]!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant="ghost" size="sm" aria-label={text.model.label} className="h-10 max-w-36 shrink-0 gap-1 rounded-full px-3 text-muted-foreground" />}>
        <SparklesIcon data-icon="inline-start" />
        <span className="truncate">{current.label}</span>
        <ChevronDownIcon data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="max-h-72 overflow-y-auto">
        <DropdownMenuGroup>
          {options.map((option) => (
            <DropdownMenuItem key={option.id} onClick={() => onChange(option.id)}>
              <span className="flex-1">{option.label}</span>
              {option.id === current.id && <CheckIcon aria-hidden />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <p className="px-2 py-1.5 text-xs text-muted-foreground">{text.model.hint}</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BotLine(props: { reply: BotReply; text: ChatText; format: NumberFormat; live: boolean; undone: boolean; busy: boolean; onPick: (appId: string) => void; onUndo: () => void; choices: Choices; changes?: { account?: string; category?: string }; onCorrect: (field: "account" | "category", appId: string) => void }) {
  return <ReplyView reply={props.reply} t={props.text} format={props.format} live={props.live} undone={props.undone} busy={props.busy} onPick={props.onPick} onUndo={props.onUndo} choices={props.choices} changes={props.changes} onCorrect={props.onCorrect} />;
}
