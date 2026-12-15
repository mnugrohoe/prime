import { Button } from "@/components/ui/button";
import { getMessages } from "@/lib/i18n/dictionaries";
import { canWrite } from "./mcp.oauth.rules";
import { disconnectApp } from "./mcp.oauth.actions";
import { listConnections } from "./mcp.oauth.store";

// Settings → API keys, under the keys: the apps a member let in with OAuth, with a button that cuts one off at once.

const fill = (template: string, values: Record<string, string>) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), template);

export async function ConnectedApps({ formatTime, userId, all }: { formatTime: (iso: string) => string; userId: string; all: boolean }) {
  const { oauth: t } = await getMessages();
  const connections = await listConnections(all ? undefined : userId);
  return (
    <section className="flex flex-col gap-2" aria-labelledby="connected-apps">
      <h3 id="connected-apps" className="text-sm font-medium">{t.connected}</h3>
      <p className="text-xs text-muted-foreground">{t.connectedHint}</p>
      {connections.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.empty}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {connections.map((c) => (
            <li key={c.family} className="flex items-center gap-3 p-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{c.clientName} <span className="font-normal text-muted-foreground">{fill(t.by, { name: c.userName })}</span></span>
                <span className="text-xs text-muted-foreground">
                  {canWrite(c.scope) ? t.readWrite : t.readOnly} · {c.lastUsedAt ? fill(t.lastUsed, { time: formatTime(c.lastUsedAt.toISOString()) }) : t.neverUsed}
                </span>
              </div>
              <form action={disconnectApp}>
                <input type="hidden" name="family" value={c.family} />
                <Button type="submit" variant="outline" size="sm" className="min-h-11 md:min-h-7">{t.disconnect}</Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
