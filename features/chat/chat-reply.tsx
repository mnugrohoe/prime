"use client";

import { SenText } from "@/components/money";
import type { BotReply } from "@/features/assistant/client";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";

// A bot reply, written on screen in the member's language from its stored data (the database keeps the
// facts, never the sentence). The tool summaries are short by design (features/assistant/assistant.rules.ts).

export type ChatText = Messages["chat"];

const day = (iso: string) => formatDate(new Date(`${iso}T00:00:00Z`));
const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), template);

interface Listed {
  more?: number;
}
interface Balances extends Listed {
  totalIdr: number;
  accounts: { name: string; currency: string; balance: number }[];
}
interface Spending extends Listed {
  totalIdr: number;
  categories: { name: string; spentIdr: number }[];
}
interface Budget extends Listed {
  leftIdr: number;
  categories: { name: string; leftIdr: number }[];
}
interface Bills extends Listed {
  bills: { name: string; amountIdr: number; due: string; overdue: boolean }[];
}
interface Todos extends Listed {
  todos: { title: string; assignee: string; dueDate: string | null; overdue: boolean }[];
}

function Rows({ rows, more, t, format }: { rows: { key: string; left: React.ReactNode; right?: React.ReactNode }[]; more?: number; t: ChatText; format: NumberFormat }) {
  if (rows.length === 0) return <p>{t.answer.nothing}</p>;
  return (
    <ul className="flex flex-col gap-1">
      {rows.map((row) => (
        <li key={row.key} className="flex items-baseline justify-between gap-4">
          <span className="min-w-0 truncate">{row.left}</span>
          {row.right !== undefined && (
            <span className="shrink-0 tabular-nums">{typeof row.right === "string" ? <SenText format={format}>{row.right}</SenText> : row.right}</span>
          )}
        </li>
      ))}
      {more ? <li className="text-muted-foreground">{fill(t.answer.more, { count: more })}</li> : null}
    </ul>
  );
}

function Answer({ reply, t, format }: { reply: Extract<BotReply, { kind: "answer" }>; t: ChatText; format: NumberFormat }) {
  const idr = (n: number) => formatMoney(n, "IDR", format);
  const heading = (title: string, total?: string) => (
    <p className="font-medium">
      {title}
      {total ? <span className="text-muted-foreground"> · {total}</span> : null}
    </p>
  );
  switch (reply.tool) {
    case "get_balances": {
      const d = reply.data as unknown as Balances;
      return (
        <>
          {heading(t.answer.balances, fill(t.answer.total, { amount: idr(d.totalIdr) }))}
          <Rows t={t} format={format} more={d.more} rows={d.accounts.map((a) => ({ key: a.name, left: a.name, right: formatMoney(a.balance, a.currency as Currency, format) }))} />
        </>
      );
    }
    case "get_spending": {
      const d = reply.data as unknown as Spending;
      return (
        <>
          {heading(t.answer.spending, fill(t.answer.total, { amount: idr(d.totalIdr) }))}
          <Rows t={t} format={format} more={d.more} rows={d.categories.map((c) => ({ key: c.name, left: c.name, right: idr(c.spentIdr) }))} />
        </>
      );
    }
    case "get_budget_left": {
      const d = reply.data as unknown as Budget;
      const left = (n: number) => fill(n >= 0 ? t.answer.left : t.answer.over, { amount: idr(Math.abs(n)) });
      return (
        <>
          {heading(t.answer.budget, left(d.leftIdr))}
          <Rows t={t} format={format} more={d.more} rows={d.categories.map((c) => ({ key: c.name, left: c.name, right: left(c.leftIdr) }))} />
        </>
      );
    }
    case "get_bills_due": {
      const d = reply.data as unknown as Bills;
      return (
        <>
          {heading(t.answer.bills)}
          <Rows
            t={t}
            format={format}
            more={d.more}
            rows={d.bills.map((b) => ({
              key: `${b.name}-${b.due}`,
              left: <>{b.name}<span className="text-muted-foreground"> · {b.overdue ? t.answer.overdue : fill(t.answer.due, { date: day(b.due) })}</span></>,
              right: idr(b.amountIdr),
            }))}
          />
        </>
      );
    }
    case "get_todos": {
      const d = reply.data as unknown as Todos;
      return (
        <>
          {heading(t.answer.todos)}
          <Rows
            t={t}
            format={format}
            more={d.more}
            rows={d.todos.map((x) => ({
              key: `${x.title}-${x.dueDate ?? ""}`,
              left: x.title,
              right: x.overdue ? t.answer.overdue : x.dueDate ? day(x.dueDate) : undefined,
            }))}
          />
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
}: {
  reply: BotReply;
  t: ChatText;
  format: NumberFormat;
  live: boolean;
  undone: boolean;
  busy: boolean;
  onPick: (appId: string) => void;
  onUndo: () => void;
}) {
  switch (reply.kind) {
    case "answer":
      return <Answer reply={reply} t={t} format={format} />;
    case "saved":
      return (
        <div className="flex flex-col gap-2">
          <p>
            <SenText format={format}>
            {fill(t.saved, {
              amount: formatMoney(reply.amount, reply.currency as Currency, format),
              category: reply.category,
              account: reply.account,
              date: day(reply.date),
            })}
            </SenText>
          </p>
          {!undone && (
            <Button type="button" variant="outline" size="sm" className="self-start" disabled={busy} onClick={onUndo}>
              {t.undo}
            </Button>
          )}
        </div>
      );
    case "todoSaved":
      return <p>{fill(t.todoSaved, { assignee: reply.assignee, title: reply.title })}</p>;
    case "undone":
      return <p>{t.undone}</p>;
    case "ask":
      return (
        <div className="flex flex-col gap-2">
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
    case "unknown":
      return <p>{t.unknown}</p>;
    default:
      return <p>{t.failed}</p>;
  }
}
