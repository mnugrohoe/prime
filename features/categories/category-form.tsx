"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { transactionTypes, type TransactionType } from "@/lib/domain";
import { saveCategory, setCategoryActive } from "./category.actions";
import { defaultFlags, isFixed, isGroup, normalizeKeyword, type Category } from "./category.rules";
import { CategoryIconPicker } from "./category-icon-picker";
import { isCategoryIcon } from "./category.icons";
import { useSaveAction } from "@/hooks/use-save-action";
import { SwitchRow, activeError, type CategoriesText } from "./categories-parts";

export function CategoryForm({
  category,
  used,
  all,
  text,
  onDone,
}: {
  category: Category | null;
  /** Entries that use it, shown under the buttons. */
  used: number;
  /** Every category: the groups it can go under. */
  all: Category[];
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
  const aboutOf = (title: string) => text.common.aboutTip.replace("{title}", title);
  const [parentAppId, setParentAppId] = useState<string | null>(category?.parentAppId ?? null);
  const [remarks, setRemarks] = useState(category?.remarks ?? "");
  const [icon, setIcon] = useState<string | null>(isCategoryIcon(category?.icon) ? category.icon : null);
  // a group stays top level; the others may go under a top-level, unfixed category of their type
  const hasChildren = category !== null && isGroup(category, all);
  const groups = all
    .filter(
      (c) =>
        c.type === type &&
        c.appId !== category?.appId &&
        !c.parentAppId &&
        !isFixed(c.name) &&
        (c.active || c.appId === category?.parentAppId),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const { result, pending, run } = useSaveAction(onDone, common.saved);
  const fields = fieldErrorsOf(result);

  const nameError = fields.name?.includes("taken")
    ? t.errors.taken
    : fields.name?.includes("fixed")
      ? t.errors.fixed
      : fields.name
        ? errors.VALIDATION
        : undefined;
  const parentReason = fields.parentAppId?.[0] as keyof typeof t.errors.parent | undefined;
  const parentError = parentReason ? (t.errors.parent[parentReason] ?? errors.VALIDATION) : undefined;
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
    run(() => saveCategory(category?.appId ?? null, { name, type, ...flags, parentAppId, remarks, icon, keywords: list }));
  }

  function toggleActive() {
    if (!category) return;
    run(() => setCategoryActive(category.appId, !category.active));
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
        <Field id="category-icon" label={t.icon}>
          <CategoryIconPicker id="category-icon" value={icon} onChange={setIcon} name={name} type={type} text={t.iconPicker} />
        </Field>
        <Field id="category-type" label={t.type} tip={t.typeHint} tipLabel={aboutOf(t.type)} error={fields.type ? t.errors.fixed : undefined}>
          <ChoiceSelect
            id="category-type"
            value={type}
            disabled={fixed || category !== null}
            onValueChange={(next) => {
              setType(next);
              setParentAppId(null);
              if (!category) setFlags(defaultFlags(next));
            }}
            choices={transactionTypes.map((value) => ({ value, label: types[value] }))}
          />
        </Field>
        <Field id="category-parent" label={t.parent} tip={t.parentHint} tipLabel={aboutOf(t.parent)} error={parentError}>
          <ChoiceSelect<string | null>
            id="category-parent"
            value={parentAppId}
            disabled={hasChildren}
            onValueChange={setParentAppId}
            choices={[{ value: null, label: t.noParent }, ...groups.map((g) => ({ value: g.appId, label: g.name }))]}
            {...describedBy("category-parent", parentError)}
          />
        </Field>
        <Field id="category-remarks" label={t.remarks} tip={t.remarksHint} tipLabel={aboutOf(t.remarks)}>
          <Input
            id="category-remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            maxLength={300}
            {...describedBy("category-remarks", undefined)}
          />
        </Field>
        <SwitchRow
          id="category-reports"
          label={t.inReports}
          hint={t.inReportsHint}
          tipLabel={aboutOf(t.inReports)}
          checked={flags.inReports}
          onChange={(inReports) => setFlags((f) => ({ ...f, inReports }))}
        />
        <SwitchRow
          id="category-wealth"
          label={t.inWealth}
          hint={t.inWealthHint}
          tipLabel={aboutOf(t.inWealth)}
          checked={flags.inWealth}
          onChange={(inWealth) => setFlags((f) => ({ ...f, inWealth }))}
        />
        <Field id="category-keywords" label={t.keywords} tip={t.keywordsHint} tipLabel={aboutOf(t.keywords)} error={keywordError}>
          <Input
            id="category-keywords"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="indomaret, alfamart"
            {...describedBy("category-keywords", keywordError)}
          />
        </Field>
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
        {result && !result.ok && activeError(result.error.details?.fields, text) && (
          <p role="alert" className="text-sm text-destructive">
            {activeError(result.error.details?.fields, text)}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        <Button type="submit" disabled={pending}>
          {pending ? common.saving : common.saveAs.category}
        </Button>
        {category && !fixed && (
          <Button type="button" variant="outline" disabled={pending} onClick={toggleActive}>
            {category.active ? common.deactivate : common.activate}
          </Button>
        )}
        {category && !fixed && used > 0 && (
          <p className="w-full text-xs text-muted-foreground">{t.inUseShort.replace("{count}", String(used))}</p>
        )}
      </SheetFooter>
    </form>
  );
}
