"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CarIcon, ChevronRightIcon, HouseIcon, LaptopIcon, PackageIcon, PlusIcon, WashingMachineIcon } from "lucide-react";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { FormSheetContent } from "@/components/device";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { SenText } from "@/components/money";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import { toIsoDay } from "@/lib/dates";
import { defaultLocale, hasLocale, localizePath } from "@/lib/i18n/config";
import { persons, type Person } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { purchaseChoices, saveAsset, type PurchaseChoice } from "./asset.actions";
import type { Asset } from "./asset.queries";
import { assetStatuses, assetTypes, warrantyEnded, type AssetStatus, type AssetType } from "./asset.rules";
import { useDayText } from "@/components/day-text";

export interface AssetText {
  t: Messages["assets"];
  common: Messages["common"];
  errors: Messages["errors"];
  people: Messages["people"];
}

const icons: Record<AssetType, typeof PackageIcon> = { PROPERTY: HouseIcon, VEHICLE: CarIcon, GADGET: LaptopIcon, APPLIANCE: WashingMachineIcon };

/** The page's title comes in as heading, so Add sits beside it as on Recurring, Debts and Categories. */
export function AssetsPanel({ heading, assets, format, locale, today, text }: { heading: React.ReactNode; assets: Asset[]; format: NumberFormat; locale: string; today: string; text: AssetText }) {
  const writeDay = useDayText();
  const { t } = text;
  const [editing, setEditing] = useState<Asset | "new" | null>(null);
  const [showGone, setShowGone] = useState(false);
  const { locale: routeLocale } = useParams<{ locale?: string }>();
  const shown = assets.filter((a) => showGone || a.status === "ACTIVE");
  const gone = assets.filter((a) => a.status !== "ACTIVE").length;

  return (
    <>
      {/* one header: the title, then Add (2026-12-17, same as Recurring, Debts and Categories) */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        {heading}
        <Button className="self-start sm:self-auto" onClick={() => setEditing("new")}>
          <PlusIcon /> {t.add}
        </Button>
      </header>
    <div className="flex flex-col gap-4">
      {gone > 0 && (
        <label className="flex min-h-12 items-center gap-2 self-start text-sm md:min-h-0">
          <Switch checked={showGone} onCheckedChange={setShowGone} />
          {t.showGone} ({gone})
        </label>
      )}

      {shown.length === 0 ? (
        <EmptyState icon={<PackageIcon />} caption={t.empty} />
      ) : (
        // cards in a grid (owner 2026-12-17); the picture is a placeholder, the type's icon, until assets hold photos
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {shown.map((asset) => {
            const Icon = icons[asset.type];
            const value = asset.status === "SOLD" ? asset.soldPriceIdr : (asset.currentValueIdr ?? asset.purchasePriceIdr);
            return (
              <li key={asset.appId} className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-card">
                <button type="button" onClick={() => setEditing(asset)} className="flex min-w-0 flex-1 flex-col text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                  <span aria-hidden className="flex aspect-4/3 w-full items-center justify-center bg-muted">
                    <Icon className="size-10 text-muted-foreground" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1 p-3">
                    <span className="line-clamp-2 text-sm font-medium">{asset.name}</span>
                    {asset.status !== "ACTIVE" && <Badge variant="secondary" className="self-start">{t.statuses[asset.status]}</Badge>}
                    <span className="truncate text-xs text-muted-foreground">
                      {[t.types[asset.type], asset.plateNumber, asset.owner && text.people[asset.owner]].filter(Boolean).join(" · ")}
                    </span>
                    {asset.warrantyEnd && <span className="truncate text-xs text-muted-foreground">{(warrantyEnded(asset.warrantyEnd, today) ? t.warrantyEnded : t.warrantyUntil).replace("{date}", writeDay(asset.warrantyEnd))}</span>}
                    {value !== null && (
                      <span className="mt-auto pt-1 text-sm tabular-nums">
                        <SenText format={format}>{formatMoney(value, "IDR", format)}</SenText>
                      </span>
                    )}
                  </span>
                </button>
                {asset.type === "VEHICLE" && (
                  <Link href={`${localizePath(hasLocale(routeLocale) ? routeLocale : defaultLocale, "/assets")}/${asset.appId}`} aria-label={`${t.details}: ${asset.name}`} className="flex min-h-11 items-center justify-center gap-1 border-t text-xs text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                    {t.details}
                    <ChevronRightIcon aria-hidden className="size-4" />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && (
            <AssetForm key={editing === "new" ? "new" : editing.appId} asset={editing === "new" ? null : editing} format={format} locale={locale} text={text} onDone={() => setEditing(null)} />
          )}
        </FormSheetContent>
      </Sheet>
    </div>
    </>
  );
}

const iso = (date: Date | null | undefined) => (date ? toIsoDay(date) : "");

function AssetForm({ asset, format, locale, text, onDone }: { asset: Asset | null; format: NumberFormat; locale: string; text: AssetText; onDone: () => void }) {
  const writeDay = useDayText();
  const { t, common, errors } = text;
  const [values, setValues] = useState(() => ({
    name: asset?.name ?? "",
    type: (asset?.type ?? "GADGET") as AssetType,
    status: (asset?.status ?? "ACTIVE") as AssetStatus,
    owner: (asset?.owner ?? "") as Person | "",
    purchaseDate: iso(asset?.purchaseDate),
    purchasePriceIdr: asset?.purchasePriceIdr ?? null,
    transactionAppId: asset?.transactionAppId ?? "",
    currentValueIdr: asset?.currentValueIdr ?? null,
    location: asset?.location ?? "",
    serialNumber: asset?.serialNumber ?? "",
    warrantyEnd: iso(asset?.warrantyEnd),
    plateNumber: asset?.plateNumber ?? "",
    soldDate: iso(asset?.soldDate),
    soldPriceIdr: asset?.soldPriceIdr ?? null,
    remarks: asset?.remarks ?? "",
    taxDue: "",
    plateDue: "",
    insuranceDue: "",
  }));
  type Values = typeof values;
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));
  const [choices, setChoices] = useState<PurchaseChoice[]>([]);
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  const errorOf = (field: string) => {
    const code = fields[field]?.[0];
    if (!code) return undefined;
    return code === "required" ? t.errors.soldDate : code === "order" ? t.errors.order : code === "gone" ? t.errors.gone : errors.VALIDATION;
  };

  // the purchase picker offers the entries around the purchase date
  const linked = asset?.transactionAppId ?? null;
  useEffect(() => {
    let current = true;
    void purchaseChoices(values.purchaseDate, linked).then((found) => {
      if (current && found.ok) setChoices(found.data);
    });
    return () => {
      current = false;
    };
  }, [values.purchaseDate, linked]);

  const textField = (key: "name" | "location" | "serialNumber" | "plateNumber" | "remarks", max: number) => (
    <Field id={`asset-${key}`} label={t[key]} hint={key === "name" ? undefined : common.optional} error={errorOf(key)}>
      <Input
        id={`asset-${key}`}
        value={values[key]}
        onChange={(e) => set(key, e.target.value)}
        maxLength={max}
        required={key === "name"}
        {...describedBy(`asset-${key}`, errorOf(key), key === "name" ? undefined : common.optional)}
      />
    </Field>
  );
  const moneyField = (key: "purchasePriceIdr" | "currentValueIdr" | "soldPriceIdr") => (
    <Field id={`asset-${key}`} label={t[key]} hint={common.optional}>
      <AmountInput
        id={`asset-${key}`}
        value={values[key]}
        onValueChange={(value) => set(key, value)}
        currency="IDR"
        format={format}
        invalidText={common.calculatorInvalid}
        resultText={common.calculatorResult}
        calculator={common.calculator}
        aria-describedby={`asset-${key}-hint`}
      />
    </Field>
  );
  const dayField = (key: "purchaseDate" | "warrantyEnd" | "soldDate" | "taxDue" | "plateDue" | "insuranceDue") => (
    <Field id={`asset-${key}`} label={t[key]} hint={key === "soldDate" ? undefined : common.optional} error={errorOf(key)}>
      <DateField
        id={`asset-${key}`}
        value={values[key]}
        onChange={(value) => set(key, value)}
        locale={locale}
        common={common}
        clearLabel={t.noDate}
        maxYear={new Date().getFullYear() + 20}
        {...describedBy(`asset-${key}`, errorOf(key), key === "soldDate" ? undefined : common.optional)}
      />
    </Field>
  );

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const saved = await saveAsset(asset?.appId ?? null, values);
          setResult(saved);
          if (saved.ok) {
            toast.add(saved.data.datesFailed ? { title: t.datesFailed, type: "error" } : { title: common.saved, type: "success" });
            onDone();
          }
        });
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{asset ? t.edit : t.add}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        {textField("name", 60)}
        <Field id="asset-type" label={t.type}>
          <ChoiceSelect id="asset-type" value={values.type} onValueChange={(v) => set("type", v)} choices={assetTypes.map((v) => ({ value: v, label: t.types[v] }))} />
        </Field>
        {values.type === "VEHICLE" && textField("plateNumber", 15)}
        {!asset && values.type === "VEHICLE" && (
          <fieldset className="flex flex-col gap-4">
            <legend className="mb-2 text-sm font-medium">{t.reminderDates}</legend>
            {dayField("taxDue")}
            {dayField("plateDue")}
            {dayField("insuranceDue")}
          </fieldset>
        )}
        <Field id="asset-owner" label={t.owner} hint={common.optional}>
          <ChoiceSelect
            id="asset-owner"
            value={values.owner}
            onValueChange={(v) => set("owner", v)}
            choices={[{ value: "" as Person | "", label: common.none }, ...persons.map((p) => ({ value: p as Person | "", label: text.people[p] }))]}
          />
        </Field>
        {dayField("purchaseDate")}
        {moneyField("purchasePriceIdr")}
        {(values.purchaseDate || values.transactionAppId) && (
          <Field id="asset-transaction" label={t.transaction} hint={t.transactionHint} error={errorOf("transactionAppId")}>
            <ChoiceSelect
              id="asset-transaction"
              value={values.transactionAppId}
              onValueChange={(v) => set("transactionAppId", v)}
              search={common.listSearch}
              choices={[
                { value: "", label: common.none },
                ...choices.map((c) => ({ value: c.appId, label: c.description || writeDay(c.date), detail: `${writeDay(c.date)} · ${formatMoney(c.amount, "IDR", format)}` })),
              ]}
              {...describedBy("asset-transaction", errorOf("transactionAppId"), t.transactionHint)}
            />
          </Field>
        )}
        {moneyField("currentValueIdr")}
        {textField("location", 60)}
        {textField("serialNumber", 60)}
        {dayField("warrantyEnd")}
        <Field id="asset-status" label={t.status}>
          <ChoiceSelect id="asset-status" value={values.status} onValueChange={(v) => set("status", v)} choices={assetStatuses.map((v) => ({ value: v, label: t.statuses[v] }))} />
        </Field>
        {values.status === "SOLD" && dayField("soldDate")}
        {values.status === "SOLD" && moneyField("soldPriceIdr")}
        {textField("remarks", 200)}
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
      </div>
      <SheetFooter>
        <Button type="submit" disabled={pending}>
          {pending ? common.saving : common.saveAs.asset}
        </Button>
      </SheetFooter>
    </form>
  );
}
