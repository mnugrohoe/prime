import { BugIcon } from "lucide-react";
import type { Messages } from "@/lib/i18n/messages";
import { getSheetsSetting } from "@/lib/sheets-config";
import { spreadsheetUrl } from "@/lib/sheets-link";
import { getCurrentUser } from "@/features/auth";

// The debug bar (Developer debug mode, Settings → Developer): who is signed in and which spreadsheets
// this request used. Rendered behind Suspense in the app shell; nothing for anyone else.

export async function DebugBar({ t }: { t: Messages["settings"]["developer"]["bar"] }) {
  const user = await getCurrentUser();
  if (!user?.debugMode) return null;
  const sheets = await getSheetsSetting();
  const ids = [...new Set([sheets.spreadsheetId, ...sheets.shards.map((s) => s.spreadsheetId)].filter(Boolean))] as string[];
  const rows: [string, React.ReactNode][] = [
    [t.user, <code key="user">{user.id}</code>],
    [t.role, user.role],
    [t.timezone, user.timezone],
    [
      t.sheets,
      ids.map((id) => (
        <a key={id} href={spreadsheetUrl(id)} target="_blank" rel="noreferrer" className="mr-2 underline underline-offset-2">
          {id.slice(0, 10)}…
        </a>
      )),
    ],
    [t.rendered, new Date().toISOString()],
  ];
  return (
    <details className="fixed right-2 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 md:bottom-2 max-w-[calc(100vw-1rem)] rounded-xl border bg-popover text-xs text-popover-foreground shadow-md">
      <summary className="flex min-h-9 cursor-pointer items-center gap-1.5 px-3 font-medium">
        <BugIcon className="size-4" /> {t.label}
      </summary>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t px-3 py-2">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-all tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
