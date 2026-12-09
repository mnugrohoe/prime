import { TitleWithTip } from "@/components/info-tip";
import { Badge } from "@/components/ui/badge";
import type { Messages } from "@/lib/i18n/messages";
import type { QueueSnapshot } from "@/lib/queue-monitor";
import { RefreshButton } from "./refresh-button";

// Settings → Developer: what waits in the two queues (owner 2026-12-09). Saves still waiting are retried by
// themselves and shown nowhere else; here a Developer can watch them, with their tries and last error.

type QueueText = Messages["settings"]["developer"]["queues"];

export function QueueMonitor({ queues, t, aboutTip, time }: { queues: QueueSnapshot; t: QueueText; aboutTip: string; time: (at: Date) => string }) {
  return (
    <section aria-labelledby="queues" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <TitleWithTip as="h2" id="queues" title={t.title} tip={t.hint} aboutLabel={aboutTip.replace("{title}", t.title)} className="text-sm font-medium" />
        <RefreshButton label={t.refresh} live={t.live} liveHint={t.liveHint} />
      </div>
      <Queue
        id="queue-writes"
        title={t.writes}
        empty={t.writesEmpty}
        total={queues.writes.total}
        t={t}
        time={time}
        items={queues.writes.items.map((item) => ({
          ...item,
          badge: <Badge variant={item.state === "gaveUp" ? "destructive" : item.state === "applying" ? "secondary" : "outline"}>{t.states[item.state]}</Badge>,
        }))}
      />
      <Queue id="queue-outbox" title={t.outbox} empty={t.outboxEmpty} total={queues.outbox.total} t={t} time={time} items={queues.outbox.items} />
    </section>
  );
}

function Queue({
  id,
  title,
  empty,
  total,
  items,
  t,
  time,
}: {
  id: string;
  title: string;
  empty: string;
  total: number;
  items: (QueueSnapshot["outbox"]["items"][number] & { badge?: React.ReactNode })[];
  t: QueueText;
  time: (at: Date) => string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 id={id} className="flex items-center gap-2 text-sm text-muted-foreground">
        {title}
        <span className="tabular-nums">{total}</span>
      </h3>
      {items.length === 0 ? (
        <p className="rounded-xl border px-4 py-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul aria-labelledby={id} className="flex flex-col divide-y rounded-xl border">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-0.5 px-3 py-2 text-sm">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium">
                  {item.tab} · {item.op}
                  {item.badge}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {time(item.queuedAt)} · {t.tries.replace("{count}", String(item.tries))}
                </span>
              </span>
              {item.lastError && <span className="font-mono text-xs break-all text-muted-foreground">{item.lastError}</span>}
            </li>
          ))}
          {total > items.length && <li className="px-3 py-2 text-xs text-muted-foreground">{t.more.replace("{count}", String(total - items.length))}</li>}
        </ul>
      )}
    </div>
  );
}
