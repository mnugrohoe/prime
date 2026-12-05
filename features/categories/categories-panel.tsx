"use client";

import { useState, useTransition } from "react";
import { PlusIcon, TagsIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import type { ActionResult } from "@/lib/action-result";
import { transactionTypes, type TransactionType } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { saveCategory, setCategoryActive } from "./category.actions";
import { defaultFlags, isFixed, normalizeKeyword, type Category } from "./category.rules";
import { EmptyState } from "@/components/states";

// Settings → Categories (docs/02-DESIGN.md §3.9, Q96): one list grouped by type, a sheet to add or edit.

export interface CategoriesText {
  t: Messages["categories"];
  common: Messages["common"];
  types: Messages["transactionTypes"];
  errors: Messages["errors"];
}

export function CategoriesPanel({
  categories,
  heading,
  text,
}: {
  categories: Category[];
  /** The page title and description: Add sits beside them, as on Accounts (antislop audit 004 #2). */
  heading: { title: string; description: string };
  text: CategoriesText;
}) {
  const { t, common, types } = text;
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const shown = categories.filter((c) => showInactive || c.active);
  const inactiveCount = categories.length - categories.filter((c) => c.active).length;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold">{heading.title}</h1>
          <p className="text-sm text-muted-foreground">{heading.description}</p>
        </div>
        <Button onClick={() => setEditing("new")} className="shrink-0">
          <PlusIcon /> {t.add}
        </Button>
      </header>
      {inactiveCount > 0 && (
        <label className="-mt-2 flex items-center gap-2 self-start text-sm">
          <Switch checked={showInactive} onCheckedChange={setShowInactive} />
          {common.showInactive} ({inactiveCount})
        </label>
      )}

      {categories.length === 0 ? (
        <EmptyState icon={<TagsIcon />} caption={t.empty} />
      ) : (
        <div className="flex flex-col gap-6">
          {transactionTypes.map((type) => {
            const ofType = shown.filter((c) => c.type === type);
            if (ofType.length === 0) return null;
            return (
              <section key={type} className="flex flex-col gap-2" aria-labelledby={`type-${type}`}>
                  <h2 id={`type-${type}`} className="text-sm font-medium">
                    {types[type]}
                  </h2>
                  <ul className="flex flex-col divide-y rounded-xl border">
                    {ofType.map((category) => (
                      <li key={category.appId}>
                        <button
                          type="button"
                          onClick={() => setEditing(category)}
                          className="flex min-h-11 w-full flex-col gap-0.5 px-3 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring first:rounded-t-xl last:rounded-b-xl"
                        >
                          <span className="flex flex-wrap items-center gap-2 text-sm">
                            <span className={category.active ? "" : "text-muted-foreground"}>{category.name}</span>
                            {isFixed(category.name) && <Badge variant="outline">{t.fixed}</Badge>}
                            {!category.active && <Badge variant="secondary">{common.inactive}</Badge>}
                          </span>
                          {category.keywords.length > 0 && (
                            <span className="text-xs text-muted-foreground">
                              {t.keywordsLabel} {category.keywords.join(", ")}
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
              </section>
            );
          })}
        </div>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && (
            <CategoryForm
              key={editing === "new" ? "new" : editing.appId}
              category={editing === "new" ? null : editing}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}

function CategoryForm({
  category,
  text,
  onDone,
}: {
  category: Category | null;
  text: CategoriesText;
  onDone: () => void;
}) {
  const { t, common, types, errors } = text;
  const fixed = category !== null && isFixed(category.name);
  const [name, setName] = useState(category?.name ?? "");
  const [type, setType] = useState<TransactionType>(category?.type ?? "EXPENSE");
  const [flags, setFlags] = useState(
    category ? { inReports: category.inReports, inWealth: category.inWealth } : defaultFlags("EXPENSE"),
  );
  const [keywords, setKeywords] = useState(category?.keywords.join(", ") ?? "");
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);

  const nameError = fields.name?.includes("taken")
    ? t.errors.taken
    : fields.name?.includes("fixed")
      ? t.errors.fixed
      : fields.name
        ? errors.VALIDATION
        : undefined;
  const clash = result && !result.ok ? (result.error.details as { category?: string; keyword?: string } | undefined) : undefined;
  const keywordError = fields.keywords
    ? clash?.category && clash.keyword
      ? t.errors.keywordTaken.replace("{keyword}", clash.keyword).replace("{category}", clash.category)
      : errors.VALIDATION
    : undefined;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const list = keywords
      .split(/[,\n]/)
      .map(normalizeKeyword)
      .filter((k) => k.length > 0);
    startTransition(async () => {
      const saved = await saveCategory(category?.appId ?? null, { name, type, ...flags, keywords: list });
      setResult(saved);
      if (saved.ok) {
        toast.add({ title: common.saved, type: "success" });
        onDone();
      }
    });
  }

  function toggleActive() {
    if (!category) return;
    startTransition(async () => {
      const saved = await setCategoryActive(category.appId, !category.active);
      setResult(saved);
      if (saved.ok) {
        toast.add({ title: common.saved, type: "success" });
        onDone();
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col" noValidate>
      <SheetHeader>
        <SheetTitle>{category ? t.edit : t.add}</SheetTitle>
        {fixed && <SheetDescription>{t.fixedHint}</SheetDescription>}
        {category && !category.active && <SheetDescription>{t.inactiveHint}</SheetDescription>}
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="category-name" label={t.name} error={nameError}>
          <Input
            id="category-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            required
            disabled={fixed}
            {...describedBy("category-name", nameError)}
          />
        </Field>
        <Field id="category-type" label={t.type} hint={t.typeHint} error={fields.type ? t.errors.fixed : undefined}>
          <ChoiceSelect
            id="category-type"
            value={type}
            disabled={fixed || category !== null}
            onValueChange={(next) => {
              setType(next);
              if (!category) setFlags(defaultFlags(next));
            }}
            choices={transactionTypes.map((value) => ({ value, label: types[value] }))}
            aria-describedby="category-type-hint"
          />
        </Field>
        <SwitchRow
          id="category-reports"
          label={t.inReports}
          hint={t.inReportsHint}
          checked={flags.inReports}
          onChange={(inReports) => setFlags((f) => ({ ...f, inReports }))}
        />
        <SwitchRow
          id="category-wealth"
          label={t.inWealth}
          hint={t.inWealthHint}
          checked={flags.inWealth}
          onChange={(inWealth) => setFlags((f) => ({ ...f, inWealth }))}
        />
        <Field id="category-keywords" label={t.keywords} hint={t.keywordsHint} error={keywordError}>
          <Input
            id="category-keywords"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="indomaret, alfamart"
            {...describedBy("category-keywords", keywordError, t.keywordsHint)}
          />
        </Field>
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        <Button type="submit" disabled={pending}>
          {pending ? common.saving : common.save}
        </Button>
        {category && !fixed && (
          <Button type="button" variant="outline" disabled={pending} onClick={toggleActive}>
            {category.active ? common.deactivate : common.activate}
          </Button>
        )}
      </SheetFooter>
    </form>
  );
}

function SwitchRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-describedby={`${id}-hint`} />
    </div>
  );
}
