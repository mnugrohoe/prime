"use client";

import { SenText } from "@/components/money";
import { useState } from "react";
import { linkNames, repairMarkdown, TOP, type BotReply, type SavedChange } from "@/features/assistant/client";
import { ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Markdown } from "./chat-markdown";

/** A written answer longer than this opens folded (progressive disclosure): the top of it shows, the rest is one tap away. */
const FOLD_AT = 700;

function Folded({ long, text, less, children }: { long: boolean; text: string; less: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!long) return <>{children}</>;
  return (
    <div>
      <div className={open ? undefined : "relative max-h-56 overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)]"}>{children}</div>
      <Button type="button" variant="link" size="xs" className="mt-1 h-auto px-0" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? less : text}
      </Button>
    </div>
  );
}
import { ChatTable, type CellAlign } from "./chat-table";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { useDayText } from "@/components/day-text";

// A bot reply, written on screen in the member's language from its stored data (the database keeps the
// facts, never the sentence). The tool summaries are short by design (features/assistant/assistant.rules.ts).

export type ChatText = Messages["chat"];

const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), template);

interface Listed {
  more?: number;
}
interface Balances extends Listed {
  totalIdr: number;
  accounts: { name: string; currency: string; balance: number }[];
}
interface Entries extends Listed {
  period?: { from: string; to: string };
  entries: { date: string; description: string; category: string; amount: number; currency: string; income?: boolean }[];
}
interface Spending extends Listed {
  totalIdr: number;
  account?: string;
  category?: string;
  period?: { from: string; to: string };
  categories: { name: string; spentIdr: number }[];
}
interface Budget extends Listed {
  category?: string;
  period?: { from: string; to: string };
  leftIdr: number;
  categories: { name: string; leftIdr: number }[];
}
interface Bills extends Listed {
  bills: { name: string; amountIdr: number; due: string; overdue: boolean }[];
}
interface Todos extends Listed {
  todos: { title: string; assignee: string; dueDate: string | null; overdue: boolean }[];
}

const Note = ({ more, t }: { more?: number; t: ChatText }) => (more ? <p className="-mt-1 text-sm text-muted-foreground">{fill(t.answer.more, { count: more })}</p> : null);

/**
 * A data answer's table: TOP rows, and a tap opens the rest the answer kept (assistant.rules.ts KEPT). Rows past
 * what was kept, and answers stored before it kept more, stay a plain "and N more".
 */
export function Listing({ head, align, rows, more, t }: { head: string[]; align: CellAlign[]; rows: { key: string; cells: React.ReactNode[] }[]; more?: number; t: ChatText }) {
  const [open, setOpen] = useState(false);
  const hidden = rows.length - TOP;
  const shown = open || hidden <= 0 ? rows : rows.slice(0, TOP);
  return (
    <>
      <ChatTable head={head} align={align} rows={shown} />
      {hidden > 0 && (
        <Button type="button" variant="link" size="sm" className="-mt-1 px-0" aria-expanded={open} onClick={() => setOpen((was) => !was)}>
          {open ? t.answer.showFewer : fill(t.answer.showMore, { count: hidden })}
          <ChevronDownIcon aria-hidden className={open ? "rotate-180" : undefined} />
        </Button>
      )}
      {open || hidden <= 0 ? <Note more={more} t={t} /> : null}
    </>
  );
}

function Answer({ reply, t, format }: { reply: Extract<BotReply, { kind: "answer" }>; t: ChatText; format: NumberFormat }) {
  const day = useDayText();
  const idr = (n: number) => formatMoney(n, "IDR", format);
  const money = (text: string) => <SenText format={format}>{text}</SenText>;
  const cols = t.answer.cols;
  // a span other than this month is written after the title
  const span = (p?: { from: string; to: string }) => (p ? (p.from === p.to ? day(p.from) : `${day(p.from)} – ${day(p.to)}`) : "");
  const titled = (plain: string, current: string, p?: { from: string; to: string }) => (p ? `${plain} ${span(p)}` : current);
  const heading = (title: string, total?: string) => (
    <p className="font-medium">
      {title}
      {total ? <span className="text-muted-foreground"> · {money(total)}</span> : null}
    </p>
  );
  const table = (head: string[], align: CellAlign[], rows: { key: string; cells: React.ReactNode[] }[], more?: number) =>
    rows.length === 0 ? (
      <p>{t.answer.nothing}</p>
    ) : (
      <Listing head={head} align={align} rows={rows} more={more} t={t} />
    );
  switch (reply.tool) {
    case "get_balances": {
      const d = reply.data as unknown as Balances;
      return (
        <>
          {heading(t.answer.balances, fill(t.answer.total, { amount: idr(d.totalIdr) }))}
          {table([cols.account, cols.balance], [null, "right"], d.accounts.map((a) => ({ key: a.name, cells: [a.name, money(formatMoney(a.balance, a.currency as Currency, format))] })), d.more)}
        </>
      );
    }
    case "get_spending": {
      const d = reply.data as unknown as Spending;
      return (
        <>
          {heading([titled(t.answer.spendingIn, t.answer.spending, d.period), d.category, d.account].filter(Boolean).join(" · "), fill(t.answer.total, { amount: idr(d.totalIdr) }))}
          {table([cols.category, cols.spent], [null, "right"], d.categories.map((c) => ({ key: c.name, cells: [c.name, money(idr(c.spentIdr))] })), d.more)}
        </>
      );
    }
    case "recent_transactions": {
      const d = reply.data as unknown as Entries;
      return (
        <>
          {heading([t.answer.entries, span(d.period)].filter(Boolean).join(" · "))}
          {table(
            [cols.date, cols.entry, cols.amount],
            [null, null, "right"],
            d.entries.map((e, n) => ({ key: `${e.date}-${n}`, cells: [day(e.date), e.description || e.category, e.income ? <span key="v" className="font-medium text-income">+{money(formatMoney(e.amount, e.currency as Currency, format))}</span> : money(formatMoney(e.amount, e.currency as Currency, format))] })),
            d.more,
          )}
        </>
      );
    }
    case "get_budget_left": {
      const d = reply.data as unknown as Budget;
      const left = (n: number) => fill(n >= 0 ? t.answer.left : t.answer.over, { amount: idr(Math.abs(n)) });
      return (
        <>
          {heading([titled(t.answer.budgetIn, t.answer.budget, d.period), d.category].filter(Boolean).join(" · "), left(d.leftIdr))}
          {table([cols.category, cols.left], [null, "right"], d.categories.map((c) => ({ key: c.name, cells: [c.name, <span key="v" className={c.leftIdr < 0 ? "text-destructive" : undefined}>{money(left(c.leftIdr))}</span>] })), d.more)}
        </>
      );
    }
    case "get_bills_due": {
      const d = reply.data as unknown as Bills;
      return (
        <>
          {heading(t.answer.bills)}
          {table(
            [cols.bill, cols.due, cols.amount],
            [null, null, "right"],
            d.bills.map((b) => ({
              key: `${b.name}-${b.due}`,
              cells: [b.name, <span key="d" className={b.overdue ? "text-destructive" : undefined}>{b.overdue ? t.answer.overdue : day(b.due)}</span>, money(idr(b.amountIdr))],
            })),
            d.more,
          )}
        </>
      );
    }
    case "get_todos": {
      const d = reply.data as unknown as Todos;
      return (
        <>
          {heading(t.answer.todos)}
          {table(
            [cols.todo, cols.assignee, cols.due],
            [null, null, null],
            d.todos.map((x) => ({
              key: `${x.title}-${x.dueDate ?? ""}`,
              cells: [x.title, x.assignee, <span key="d" className={x.overdue ? "text-destructive" : undefined}>{x.overdue ? t.answer.overdue : x.dueDate ? day(x.dueDate) : "–"}</span>],
            })),
            d.more,
          )}
        </>
      );
    }
    default:
      return <p>{t.unknown}</p>;
  }
}

export function ReplyView({
  reply,
  t,
  format,
  /** The last message: its options can still be tapped. */
  live,
  undone,
  busy,
  onPick,
  onUndo,
  choices,
  changes,
  onCorrect,
}: {
  reply: BotReply;
  t: ChatText;
  format: NumberFormat;
  live: boolean;
  undone: boolean;
  busy: boolean;
  onPick: (appId: string) => void;
  onUndo: () => void;
  /** The accounts and categories the chips under a saved reply offer. */
  choices: Choices;
  /** What the member changed on this saved transaction since. */
  changes?: SavedChange;
  onCorrect: (field: "account" | "category", appId: string) => void;
}) {
  const day = useDayText();
  switch (reply.kind) {
    case "answer":
      return <Answer reply={reply} t={t} format={format} />;
    case "answers":
      return (
        <div className="flex flex-col gap-4">
          {reply.items.map((item, n) => (
            <div key={`${item.tool}-${n}`}>
              <Answer reply={{ kind: "answer", tool: item.tool, data: item.data }} t={t} format={format} />
            </div>
          ))}
        </div>
      );
    case "saved":
      return (
        <div className="flex flex-col gap-2">
          <p>
            <SenText format={format}>
            {fill(t.saved, {
              amount: formatMoney(reply.amount, reply.currency as Currency, format),
              category: changes?.category ?? reply.category,
              account: changes?.account ?? reply.account,
              date: day(reply.date),
            })}
            </SenText>
          </p>
          {(changes?.links ?? linkNames(reply.links)) && <p className="text-muted-foreground">{fill(t.linked, { names: changes?.links ?? linkNames(reply.links) })}</p>}
          {!undone && (
            <div className="flex flex-wrap gap-2">
              <Chip label={t.answer.cols.category} value={changes?.category ?? reply.category} options={choices.categories} disabled={busy} onChoose={(appId) => onCorrect("category", appId)} />
              <Chip label={t.answer.cols.account} value={changes?.account ?? reply.account} options={choices.accounts} disabled={busy} onChoose={(appId) => onCorrect("account", appId)} />
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onUndo}>
                {t.undo}
              </Button>
            </div>
          )}
        </div>
      );
    case "savedMany":
      return (
        <div className="flex flex-col gap-2">
          <p>{fill(t.savedMany, { count: String(reply.items.length) })}</p>
          <ul className="flex flex-col gap-1">
            {reply.items.map((item) => (
              <li key={item.appId}>
                <SenText format={format}>
                  {`${item.description} · ${formatMoney(item.amount, item.currency as Currency, format)} · ${item.category} · ${item.account}`}
                </SenText>
              </li>
            ))}
          </ul>
          {!undone && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onUndo}>
                {t.undo}
              </Button>
            </div>
          )}
        </div>
      );
    case "linked":
      return <p>{reply.names ? fill(t.linked, { names: reply.names }) : t.unlinked}</p>;
    case "confirmDelete":
      return (
        <div className="flex flex-col gap-2">
          <p>{fill(t.confirmDelete, { item: reply.description || reply.category, amount: formatMoney(reply.amount, reply.currency as Currency, format), category: reply.category, account: reply.account })}</p>
          {live && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={onUndo}>
                {t.deleteEntry}
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => onPick("keep")}>
                {t.keepEntry}
              </Button>
            </div>
          )}
        </div>
      );
    case "todoSaved":
      return <p>{fill(t.todoSaved, { assignee: reply.assignee, title: reply.title })}</p>;
    case "undone":
      return <p>{t.undone}</p>;
    case "corrected":
      return <p>{fill(t.corrected, { name: reply.name })}</p>;
    case "revised": {
      const value = (e: typeof reply.after) => ({ date: day(e.date), account: e.account, category: e.category, amount: formatMoney(e.amount, e.currency as Currency, format) });
      const [before, after] = [value(reply.before), value(reply.after)];
      const fields = [["date", t.answer.cols.date], ["account", t.answer.cols.account], ["category", t.answer.cols.category], ["amount", t.answer.cols.amount]] as const;
      return (
        <div className="flex flex-col gap-2">
          <p>{fill(t.revised.title, { item: reply.after.description || reply.after.category })}</p>
          <ChatTable
            head={["", t.revised.before, t.revised.after]}
            align={[null, "right", "right"]}
            rows={fields.map(([key, label]) => ({
              key,
              cells: [label, <SenText key="b" format={format}>{before[key]}</SenText>, <span key="a" className={before[key] !== after[key] ? "font-semibold" : undefined}><SenText format={format}>{after[key]}</SenText></span>],
            }))}
          />
          {live && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onUndo}>
                {t.undo}
              </Button>
            </div>
          )}
        </div>
      );
    }
    case "error":
      return <p>{(t.correction as Record<string, string>)[reply.code] ?? t.failed}</p>;
    case "ask":
      return (
        <div className="flex flex-col gap-2">
          {(reply.done || reply.rest || reply.draft.links?.bill) && reply.draft.description && <p className="text-muted-foreground">{fill(t.askItem, { item: reply.draft.description })}</p>}
          <p>{t.ask[reply.field]}</p>
          {live && reply.options.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {reply.options.map((option) => (
                <Button key={option.appId} type="button" variant="outline" size="sm" disabled={busy} onClick={() => onPick(option.appId)}>
                  {option.name}
                </Button>
              ))}
            </div>
          )}
        </div>
      );
    case "text":
      return <Folded text={t.answer.readAll} less={t.answer.showFewer} long={reply.markdown.length > FOLD_AT}><Markdown source={repairMarkdown(reply.markdown)} labels={{ copy: t.copy, copied: t.copied }} /></Folded>;
    case "smalltalk":
      return <p>{t.smalltalk[reply.topic]}</p>;
    case "unknown":
      return <p>{t.unknown}</p>;
    default:
      return <p>{t.failed}</p>;
  }
}

export interface Choices {
  accounts: { appId: string; name: string }[];
  categories: { appId: string; name: string }[];
}

/** A chip showing what the bot picked; tapping it lists the others, and a pick fixes the saved transaction. */
function Chip({ label, value, options, disabled, onChoose }: { label: string; value: string; options: { appId: string; name: string }[]; disabled: boolean; onChoose: (appId: string) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant="outline" size="sm" disabled={disabled} />}>
        <span className="text-muted-foreground">{label}:</span> {value}
        <ChevronDownIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
        <DropdownMenuGroup>
          {options.map((option) => (
            <DropdownMenuItem key={option.appId} onClick={() => onChoose(option.appId)}>
              {option.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
