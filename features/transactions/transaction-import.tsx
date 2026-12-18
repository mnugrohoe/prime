"use client";

import { SenText } from "@/components/money";
import { useRef, useState, useTransition } from "react";
import { DownloadIcon, FileSpreadsheetIcon } from "lucide-react";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import { parseDay } from "@/lib/dates";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { commitImport, previewImport, type ImportPreview, type ImportRefusal } from "./transaction-import.actions";
import { IMPORT_MAX_BYTES, type ImportRow } from "./transaction-import.rules";
import type { Lookups } from "./transaction.view";
import type { TransactionsText } from "./transaction-list-parts";
import { useDayText } from "@/components/day-text";

// Import from the xlsx template (owner, 2026-12-07): download the template, drop the filled file (or
// pick it), see every row with its problems and possible duplicates, then import. The file is sent again
// on Import with the SHA-256 the preview returned, and the server refuses it if the bytes differ.

export function TransactionImportSheet({
  open,
  onClose,
  onImported,
  lookups,
  text,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (appIds: string[]) => void;
  lookups: Lookups;
  text: TransactionsText;
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <FormSheetContent className="data-[side=right]:sm:max-w-4xl">
        {open && <ImportForm lookups={lookups} text={text} onDone={(ids) => (onImported(ids), onClose())} />}
      </FormSheetContent>
    </Sheet>
  );
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (all, key: string) => (key in values ? String(values[key]) : all));

function ImportForm({ lookups, text, onDone }: { lookups: Lookups; text: TransactionsText; onDone: (ids: string[]) => void }) {
  const { t, errors, people } = text;
  const m = t.import;
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [withDuplicates, setWithDuplicates] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function messageOf(result: ActionResult<unknown>): string | null {
    if (result.ok) return null;
    const reason = result.error.details?.reason as ImportRefusal | undefined;
    return (reason && m.refused[reason]) || errors[result.error.code] || errors.STORAGE;
  }

  function check(next: File | undefined) {
    if (!next) return;
    setFile(next);
    setPreview(null);
    setWithDuplicates(false);
    if (!/\.xlsx$/i.test(next.name)) return setProblem(m.refused.notXlsx);
    if (next.size > IMPORT_MAX_BYTES) return setProblem(m.refused.tooLarge);
    setProblem(null);
    const form = new FormData();
    form.set("file", next);
    startTransition(async () => {
      const result = await previewImport(form);
      if (result.ok) setPreview(result.data);
      else setProblem(messageOf(result));
    });
  }

  function submit() {
    if (!file || !preview) return;
    const form = new FormData();
    form.set("file", file);
    form.set("sha256", preview.sha256);
    form.set("withDuplicates", withDuplicates ? "1" : "0");
    startTransition(async () => {
      const result = await commitImport(form);
      if (!result.ok) return setProblem(messageOf(result));
      toast.add({ title: fill(m.done, { count: result.data.rows }), type: "success" });
      onDone(result.data.appIds);
    });
  }

  const rows = preview?.rows ?? [];
  const withProblems = rows.filter((row) => row.problems.length > 0).length;
  const duplicates = rows.filter((row) => row.duplicate).length;
  const ready = rows.filter((row) => row.problems.length === 0 && !row.duplicate).length;
  const count = withProblems > 0 ? 0 : rows.filter((row) => !row.duplicate || withDuplicates).length;
  const blocked = !preview || preview.importedAt !== null || withProblems > 0 || count === 0;

  const currencyOf = (appId: string | null) => lookups.accounts.find((a) => a.appId === appId)?.currency ?? "IDR";

  return (
    <div className="flex min-h-full flex-col">
      <SheetHeader>
        <SheetTitle>{m.title}</SheetTitle>
        <SheetDescription>{m.intro}</SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-4 px-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm">{m.step1}</p>
          <a href="/api/transactions/import-template" download className={buttonVariants({ variant: "outline", className: "self-start" })}>
            <DownloadIcon /> {m.download}
          </a>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm">{m.step2}</p>
          <label
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              check(event.dataTransfer.files[0]);
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed p-6 text-center text-sm transition-colors focus-within:ring-2 focus-within:ring-ring hover:bg-muted/50",
              dragging && "border-primary bg-muted",
            )}
          >
            <FileSpreadsheetIcon className="size-6 text-muted-foreground" aria-hidden />
            <span className="font-medium">{dragging ? m.dropActive : m.drop}</span>
            <span className="text-muted-foreground">{m.orPick}</span>
            <input
              ref={input}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={(event) => {
                check(event.target.files?.[0]);
                // the same file can be picked again after it was fixed
                event.target.value = "";
              }}
            />
          </label>
          {file && preview && (
            <p className="text-xs break-all text-muted-foreground" title={preview.sha256}>
              {fill(m.fileLine, { name: file.name, hash: `${preview.sha256.slice(0, 16)}…` })}
            </p>
          )}
        </div>

        {pending && !preview && (
          <p role="status" className="text-sm text-muted-foreground">
            {m.reading}
          </p>
        )}
        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}

        {preview && (
          <>
            <p role="status" className="text-sm font-medium">
              {fill(m.summary, { ready, problems: withProblems, duplicates })}
            </p>
            {preview.importedAt && (
              <p role="alert" className="text-sm text-destructive">
                {fill(m.alreadyImported, { date: new Date(preview.importedAt).toLocaleString(lookups.locale) })}
              </p>
            )}
            {withProblems > 0 && <p className="text-sm text-destructive">{m.fixFirst}</p>}
            <div className="max-h-[50svh] overflow-auto rounded-xl border">
              <Table>
                <TableHeader className="sticky top-0 bg-background">
                  <TableRow>
                    <TableHead className="w-12">{m.columns.line}</TableHead>
                    <TableHead>{m.columns.date}</TableHead>
                    <TableHead>{m.columns.person}</TableHead>
                    <TableHead>{m.columns.account}</TableHead>
                    <TableHead>{m.columns.category}</TableHead>
                    <TableHead className="text-right">{m.columns.amount}</TableHead>
                    <TableHead>{m.columns.description}</TableHead>
                    <TableHead>{m.columns.status}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <PreviewRow key={row.line} row={row} text={text} amount={amountText(row, currencyOf, lookups)} format={lookups.format} people={people} />
                  ))}
                </TableBody>
              </Table>
            </div>
            {duplicates > 0 && withProblems === 0 && (
              <div className="flex flex-col gap-1">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={withDuplicates} onCheckedChange={(on) => setWithDuplicates(on === true)} />
                  {m.includeDuplicates}
                </label>
                <p className="text-xs text-muted-foreground">{m.duplicateHint}</p>
              </div>
            )}
          </>
        )}
      </div>

      <SheetFooter className="flex-row flex-wrap items-center gap-2">
        <Button type="button" disabled={blocked || pending} onClick={submit}>
          {pending && preview ? m.submitting : fill(m.submit, { count })}
        </Button>
        {preview && (
          <Button type="button" variant="ghost" disabled={pending} onClick={() => input.current?.click()}>
            {m.chooseAnother}
          </Button>
        )}
      </SheetFooter>
    </div>
  );
}

function amountText(row: ImportRow, currencyOf: (appId: string | null) => "IDR" | "USD", lookups: Lookups): string {
  return row.amount === null ? row.shown.amount : formatMoney(row.amount, currencyOf(row.accountAppId), lookups.format);
}

function PreviewRow({
  row,
  text,
  amount,
  format,
  people,
}: {
  row: ImportRow;
  text: TransactionsText;
  amount: string;
  format: NumberFormat;
  people: TransactionsText["people"];
}) {
  const writeDay = useDayText();
  const m = text.t.import;
  const day = row.date ? parseDay(row.date) : null;
  const bad = row.problems.length > 0;
  return (
    <TableRow className={cn(bad && "bg-destructive/5")}>
      <TableCell className="tabular-nums text-muted-foreground">{row.line}</TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">{day ? writeDay(day) : "—"}</TableCell>
      <TableCell>{row.person ? people[row.person] : "—"}</TableCell>
      <TableCell>{row.shown.account || "—"}</TableCell>
      <TableCell>{row.kind === "transfer" ? `→ ${row.shown.toAccount}` : row.shown.category || "—"}</TableCell>
      <TableCell className="text-right whitespace-nowrap tabular-nums">
        <SenText format={format}>{amount || "—"}</SenText>
      </TableCell>
      <TableCell className="max-w-56 truncate" title={row.description}>
        {row.description}
      </TableCell>
      <TableCell className={cn("min-w-48 text-xs whitespace-normal", bad ? "text-destructive" : row.duplicate ? "font-medium" : "text-muted-foreground")}>
        {bad ? row.problems.map((p) => m.problems[p]).join(" · ") : row.duplicate ? m.duplicate : m.ready}
      </TableCell>
    </TableRow>
  );
}
