"use client";

import { useActionState, useRef, useState } from "react";
import { ExternalLinkIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { looksLikeSpreadsheet, spreadsheetUrl } from "@/lib/sheets-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Messages } from "@/lib/i18n/messages";
import { saveSheets, type SettingsState } from "./settings.actions";
import { Field, FormStatus } from "./form-parts";
import type { SheetsDraft, ShardDraft } from "./settings.rules";

type T = Messages["settings"];

/** The stored setting, as the form shows it. */
export interface SheetsValues {
  spreadsheetId: string | null;
  shards: { spreadsheetId: string; years: [number, number | null]; label?: string }[];
}

type Row = ShardDraft & { id: number };
type ProblemKind = keyof T["sheets"]["problems"];
interface Problem {
  kind: ProblemKind;
  index?: number;
}

/** Opens the spreadsheet in a new tab, once the field holds something shaped like a spreadsheet. */
function OpenSheet({ value, label, text }: { value: string; label: string; text: string }) {
  if (!looksLikeSpreadsheet(value)) return null;
  return (
    <a
      href={spreadsheetUrl(value)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="inline-flex items-center gap-1 self-start text-xs font-medium text-primary underline-offset-4 hover:underline"
    >
      <ExternalLinkIcon className="size-3.5" aria-hidden />
      {text}
    </a>
  );
}

export function SheetsForm({
  values,
  serviceAccount,
  t,
  errors,
}: {
  values: SheetsValues;
  serviceAccount: string;
  t: T;
  errors: Messages["errors"];
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSheets, null);
  const nextId = useRef(values.shards.length);
  const [spreadsheet, setSpreadsheet] = useState(values.spreadsheetId ?? "");
  // default (owner, 2026-12-06): the main spreadsheet is the latest year one, unless overridden here
  const [useLatest, setUseLatest] = useState(!values.spreadsheetId && values.shards.length > 0);
  const [rows, setRows] = useState<Row[]>(() =>
    values.shards.map((shard, id) => ({
      id,
      label: shard.label ?? "",
      from: String(shard.years[0]),
      to: shard.years[1] === null ? "" : String(shard.years[1]),
      spreadsheet: shard.spreadsheetId,
    })),
  );
  const s = t.sheets;

  // the spreadsheet the app falls back to without a main one: the open-ended range, else the last range
  const latest = rows.find((row) => !row.to.trim()) ?? [...rows].sort((a, b) => Number(a.from) - Number(b.from)).at(-1);
  const draft: SheetsDraft = {
    spreadsheet: useLatest ? "" : spreadsheet,
    shards: rows.map(({ label, from, to, spreadsheet: link }) => ({ label, from, to, spreadsheet: link })),
  };
  const details = state && !state.ok ? state.error.details : undefined;
  const problems = (details?.problems as Problem[] | undefined) ?? [];
  const blocked = (details?.spreadsheets as string[] | undefined) ?? [];
  const malformed = state && !state.ok && state.error.code === "VALIDATION" && !details?.problems;
  const rowProblem = (index: number) => problems.find((p) => p.index === index);

  const update = (id: number, change: Partial<ShardDraft>) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...change } : row)));

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="sheets" value={JSON.stringify(draft)} />

      <div className="flex flex-col gap-1 rounded-lg bg-muted px-3 py-2 text-sm">
        <span className="text-muted-foreground">{s.share}</span>
        <code className="font-mono text-xs break-all select-all">{serviceAccount}</code>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <label htmlFor="useLatest" className="text-sm font-medium">
              {s.useLatest}
            </label>
            <p id="useLatest-hint" className="text-xs text-muted-foreground">
              {s.useLatestHint}
            </p>
          </div>
          <Switch id="useLatest" checked={useLatest} onCheckedChange={setUseLatest} aria-describedby="useLatest-hint" />
        </div>
        {useLatest ? (
          <div className="flex flex-col gap-1 rounded-lg border px-3 py-2 text-sm">
            {latest?.spreadsheet.trim() ? (
              <>
                <span>
                  {s.latestNow.replace("{name}", latest.label.trim() || `${latest.from}${latest.to ? `–${latest.to}` : "+"}`)}
                </span>
                <OpenSheet value={latest.spreadsheet} label={`${s.open}: ${s.main}`} text={s.open} />
              </>
            ) : (
              <span className="text-muted-foreground">{s.latestNone}</span>
            )}
          </div>
        ) : (
          <Field id="mainSpreadsheet" label={s.main} hint={s.mainHint}>
            <Input
              id="mainSpreadsheet"
              value={spreadsheet}
              onChange={(event) => setSpreadsheet(event.target.value)}
              spellCheck={false}
              autoComplete="off"
              aria-describedby="mainSpreadsheet-hint"
            />
            <OpenSheet value={spreadsheet} label={`${s.open}: ${s.main}`} text={s.open} />
          </Field>
        )}
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-medium">{s.years}</legend>
        <p className="text-xs text-muted-foreground">{s.yearsHint}</p>
        {rows.length === 0 && <p className="text-sm text-muted-foreground">{s.none}</p>}
        <ul className="flex flex-col gap-3">
          {rows.map((row, index) => {
            const problem = rowProblem(index);
            const unreachable = blocked.some((id) => row.spreadsheet.includes(id));
            const message = problem ? s.problems[problem.kind] : unreachable ? errors.SHEETS_ACCESS : undefined;
            const base = `shard-${row.id}`;
            return (
              <li key={row.id} className="flex flex-col gap-2 rounded-lg border p-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1.2fr)_5.5rem_5.5rem_auto]">
                  <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                    <Label htmlFor={`${base}-label`} className="text-xs">{s.label}</Label>
                    <Input
                      id={`${base}-label`}
                      value={row.label}
                      maxLength={40}
                      onChange={(event) => update(row.id, { label: event.target.value })}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`${base}-from`} className="text-xs">{s.from}</Label>
                    <Input
                      id={`${base}-from`}
                      inputMode="numeric"
                      value={row.from}
                      maxLength={4}
                      className="tabular-nums"
                      aria-invalid={problem ? true : undefined}
                      onChange={(event) => update(row.id, { from: event.target.value })}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`${base}-to`} className="text-xs">{s.to}</Label>
                    <Input
                      id={`${base}-to`}
                      inputMode="numeric"
                      value={row.to}
                      maxLength={4}
                      className="tabular-nums"
                      aria-invalid={problem ? true : undefined}
                      onChange={(event) => update(row.id, { to: event.target.value })}
                    />
                  </div>
                  <div className="col-span-2 flex items-end sm:col-span-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`${s.remove} ${row.label || index + 1}`}
                      onClick={() => setRows((current) => current.filter((r) => r.id !== row.id))}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`${base}-link`} className="text-xs">{s.link}</Label>
                  <Input
                    id={`${base}-link`}
                    value={row.spreadsheet}
                    spellCheck={false}
                    autoComplete="off"
                    aria-invalid={unreachable ? true : undefined}
                    aria-describedby={message ? `${base}-error` : undefined}
                    onChange={(event) => update(row.id, { spreadsheet: event.target.value })}
                  />
                  <OpenSheet value={row.spreadsheet} label={`${s.open}: ${row.label || s.link}`} text={s.open} />
                </div>
                {message && (
                  <p id={`${base}-error`} className="text-xs text-destructive">
                    {message}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => {
            const last = rows.at(-1);
            const from = last ? String((Number(last.to || last.from) || new Date().getFullYear()) + 1) : "";
            setRows((current) => [...current, { id: nextId.current++, label: "", from, to: "", spreadsheet: "" }]);
          }}
        >
          <PlusIcon /> {s.add}
        </Button>
      </fieldset>

      {problems.some((p) => p.index === undefined) && (
        <p role="alert" className="text-sm text-destructive">
          {s.problems.EMPTY}
        </p>
      )}
      {malformed && (
        <p role="alert" className="text-sm text-destructive">
          {s.problems.INVALID}
        </p>
      )}
      {blocked.length > 0 && blocked.some((id) => spreadsheet.includes(id)) && (
        <p role="alert" className="text-sm text-destructive">
          {s.main}: {errors.SHEETS_ACCESS}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? s.checking : t.save}
        </Button>
        {(state?.ok || (state && !state.ok && state.error.code === "STORAGE")) && (
          <FormStatus state={state} saved={t.saved} errors={errors} />
        )}
      </div>
    </form>
  );
}
