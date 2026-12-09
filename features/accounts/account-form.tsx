"use client";

import { DateField } from "@/components/date-field";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { AmountInput } from "@/components/amount-input";
import { NumberField, NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput } from "@/components/reui/number-field";
import { ColorPicker } from "@/components/reui/color-picker";
import { ChoiceSelect } from "@/components/choice-select";
import { accountBrandIds, accountBrands, cardLook, formatLogo, parseLogo } from "@/lib/account-brands";
import { AccountCard } from "@/components/account-card";
import { cardNetworkIds, cardNetworks, type CardNetwork } from "@/lib/card-networks";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import type { ActionResult } from "@/lib/action-result";
import { currencies, persons, type Currency, type Person } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import type { NumberFormat } from "@/lib/money";
import { saveAccount, setAccountActive } from "./account.actions";
import { BrandSearch } from "./brand-search";
import { accountTypes, type Account, type AccountType } from "./account.rules";

// The account form in a sheet (R1.4, docs/02-DESIGN.md §3.8). Card fields show for credit cards, the
// target for savings. A new account can start with its opening balance.

export interface AccountsText {
  t: Messages["accounts"];
  common: Messages["common"];
  types: Messages["accountTypes"];
  people: Messages["people"];
  errors: Messages["errors"];
}

export function AccountSheet({
  open,
  onOpenChange,
  account,
  hasRows,
  today,
  format,
  text,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: Account | null;
  /** True when the account has transactions, so its currency stays. */
  hasRows: boolean;
  today: string;
  format: NumberFormat;
  text: AccountsText;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <FormSheetContent className="sm:max-w-md">
        {open && (
          <AccountForm
            key={account?.appId ?? "new"}
            account={account}
            hasRows={hasRows}
            today={today}
            format={format}
            text={text}
            onDone={() => onOpenChange(false)}
          />
        )}
      </FormSheetContent>
    </Sheet>
  );
}

/** The picker's suggestions: ten card colors, most from the bank and wallet brands in lib/account-brands.ts. */
const cardSwatches = {
  blue: "#0060AF",
  navy: "#003D79",
  teal: "#0B6B6E",
  green: "#00744C",
  purple: "#4C3494",
  red: "#B5121B",
  brown: "#9E4A07",
  orange: "#E8590C",
  yellow: "#FDB813",
  slate: "#475569",
} as const;

/** The brand list's last item: opens the search for any other bank or wallet. */
const OTHER_BRAND = "__other";

/** A day of the month, 1 to 31, with − and + (components/reui/number-field.tsx). Empty is allowed. */
function DayField({
  id,
  label,
  value,
  onChange,
  error,
  common,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  error: string | undefined;
  common: Messages["common"];
}) {
  return (
    <Field id={id} label={label} error={error}>
      <NumberField id={id} value={value} onValueChange={onChange} min={1} max={31} step={1} format={{ maximumFractionDigits: 0 }}>
        <NumberFieldGroup>
          <NumberFieldDecrement aria-label={common.lowerField.replace("{field}", label)} />
          <NumberFieldInput {...describedBy(id, error)} />
          <NumberFieldIncrement aria-label={common.raiseField.replace("{field}", label)} />
        </NumberFieldGroup>
      </NumberField>
    </Field>
  );
}

function AccountForm({
  account,
  hasRows,
  today,
  format,
  text,
  onDone,
}: {
  account: Account | null;
  hasRows: boolean;
  today: string;
  format: NumberFormat;
  text: AccountsText;
  onDone: () => void;
}) {
  const { t, common, types, people, errors } = text;
  const router = useRouter();
  const [name, setName] = useState(account?.name ?? "");
  const [currency, setCurrency] = useState<Currency>(account?.currency ?? "IDR");
  const [type, setType] = useState<AccountType>(account?.type ?? "BANK");
  const [person, setPerson] = useState<Person | null>(account?.person ?? null);
  const [creditLimit, setCreditLimit] = useState<number | null>(account?.creditLimit ?? null);
  const [statementDay, setStatementDay] = useState<number | null>(account?.statementDay ?? null);
  const [dueDay, setDueDay] = useState<number | null>(account?.dueDay ?? null);
  const [target, setTarget] = useState<number | null>(account?.target ?? null);
  const [remarks, setRemarks] = useState(account?.remarks ?? "");
  // a brand id, another bank's website, or null to match the name
  const [brand, setBrand] = useState<string | null>(() => {
    const picked = parseLogo(account?.logo);
    return picked.brand ?? picked.domain;
  });
  const [findingBrand, setFindingBrand] = useState(false);
  const [network, setNetwork] = useState<CardNetwork | null>(parseLogo(account?.logo).network);
  const [color, setColor] = useState(account?.color ?? "");
  const [openingBalance, setOpeningBalance] = useState<number | null>(null);
  const [openingDate, setOpeningDate] = useState(today);
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);

  const reason = (field: string) => fields[field]?.[0];
  const nameError = reason("name") === "taken" ? t.errors.taken : reason("name") ? errors.VALIDATION : undefined;
  const currencyError = reason("currency") === "hasRows" ? t.errors.hasRows : undefined;
  const openingError = reason("openingBalance") === "category" ? t.errors.category : reason("openingBalance") ? errors.VALIDATION : undefined;
  const dayError = (field: string) => (reason(field) ? t.dayHint : undefined);

  function run(action: () => Promise<ActionResult<unknown>>) {
    startTransition(async () => {
      const saved = await action();
      setResult(saved);
      if (!saved.ok) return;
      toast.add({ title: common.saved, type: "success" });
      onDone();
      router.refresh();
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    run(() =>
      saveAccount(account?.appId ?? null, {
        name,
        currency,
        type,
        person,
        creditLimit,
        statementDay,
        dueDay,
        target,
        remarks,
        logo: formatLogo(brand, network),
        color,
        openingBalance: account ? null : openingBalance,
        openingDate: account ? null : openingDate,
      }),
    );
  }

  const amountProps = {
    format,
    invalidText: common.calculatorInvalid,
    resultText: common.calculatorResult,
    calculator: common.calculator,
  };

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col" noValidate>
      <SheetHeader>
        <SheetTitle>{account ? t.edit : t.add}</SheetTitle>
        {account && !account.active && <SheetDescription>{t.inactiveHint}</SheetDescription>}
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="acc-name" label={t.name} error={nameError}>
          <Input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required {...describedBy("acc-name", nameError)} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="acc-type" label={t.type}>
            <ChoiceSelect id="acc-type" value={type} onValueChange={setType} choices={accountTypes.map((v) => ({ value: v, label: types[v] }))} />
          </Field>
          <Field id="acc-currency" label={t.currency} hint={hasRows ? t.currencyHint : undefined} error={currencyError}>
            <ChoiceSelect
              id="acc-currency"
              value={currency}
              onValueChange={setCurrency}
              disabled={hasRows}
              choices={currencies.map((c) => ({ value: c, label: c }))}
              {...describedBy("acc-currency", currencyError, hasRows ? t.currencyHint : undefined)}
            />
          </Field>
        </div>
        <Field id="acc-person" label={t.person} hint={t.personHint}>
          <ChoiceSelect<Person | null>
            id="acc-person"
            value={person}
            onValueChange={setPerson}
            choices={[{ value: null, label: common.none }, ...persons.map((p) => ({ value: p, label: people[p] }))]}
            aria-describedby="acc-person-hint"
          />
        </Field>

        {type === "CREDIT_CARD" && (
          <>
            <Field id="acc-limit" label={t.creditLimit}>
              <AmountInput id="acc-limit" value={creditLimit} onValueChange={setCreditLimit} currency={currency} {...amountProps} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <DayField id="acc-statement" label={t.statementDay} value={statementDay} onChange={setStatementDay} error={dayError("statementDay")} common={common} />
              <DayField id="acc-due" label={t.dueDay} value={dueDay} onChange={setDueDay} error={dayError("dueDay")} common={common} />
            </div>
          </>
        )}
        {type === "SAVINGS" && (
          <Field id="acc-target" label={t.target}>
            <AmountInput id="acc-target" value={target} onValueChange={setTarget} currency={currency} {...amountProps} />
          </Field>
        )}

        {!account && (
          <div className="grid grid-cols-[1fr_auto] items-start gap-4">
            <Field id="acc-opening" label={t.openingBalance} hint={t.openingBalanceHint} error={openingError}>
              <AmountInput
                id="acc-opening"
                value={openingBalance}
                onValueChange={setOpeningBalance}
                currency={currency}
                allowNegative
                {...amountProps}
                {...describedBy("acc-opening", openingError, t.openingBalanceHint)}
              />
            </Field>
            <Field id="acc-opening-date" label={t.openingDate}>
              <DateField id="acc-opening-date" value={openingDate} onChange={setOpeningDate} common={common} />
            </Field>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="acc-brand" label={t.brand} hint={brand && parseLogo(brand).domain ? t.brandWebsiteHint : t.brandHint}>
            <ChoiceSelect<string | null>
              id="acc-brand"
              value={findingBrand ? OTHER_BRAND : brand}
              onValueChange={(value) => {
                setFindingBrand(value === OTHER_BRAND);
                if (value !== OTHER_BRAND) setBrand(value);
              }}
              choices={[
                { value: null, label: t.brandAuto },
                ...accountBrandIds.map((id) => ({ value: id, label: accountBrands[id].label })),
                // another bank picked earlier, by its website
                ...(brand && parseLogo(brand).domain ? [{ value: brand, label: brand }] : []),
                { value: OTHER_BRAND, label: t.brandOther },
              ]}
              aria-describedby="acc-brand-hint"
            />
          </Field>
          {(type === "BANK" || type === "CREDIT_CARD") && (
            <Field id="acc-network" label={t.network}>
              <ChoiceSelect
                id="acc-network"
                value={network}
                onValueChange={setNetwork}
                choices={[{ value: null, label: common.none }, ...cardNetworkIds.map((id) => ({ value: id, label: cardNetworks[id].label }))]}
              />
            </Field>
          )}
        </div>

        {findingBrand && (
          <BrandSearch
            t={t}
            cancelLabel={common.cancel}
            onPick={(domain) => {
              setBrand(domain);
              setFindingBrand(false);
            }}
            onCancel={() => setFindingBrand(false)}
          />
        )}

        <Field id="acc-color" label={t.color} hint={t.colorHint}>
          <div className="flex flex-wrap items-center gap-2">
            {/* the card never shows this color raw: it is tuned per theme (lib/card-color.ts) */}
            <ColorPicker
              id="acc-color"
              value={color}
              fallback={cardLook({ name, type, logo: formatLogo(brand, null) }).source}
              onChange={setColor}
              swatches={Object.entries(cardSwatches).map(([key, value]) => ({ value, label: t.colorSwatches[key as keyof typeof cardSwatches] }))}
              text={common.colorPicker}
              describedBy="acc-color-hint"
              className="w-36"
            />
            <Button type="button" variant="outline" disabled={!color} onClick={() => setColor("")}>
              {t.colorAuto}
            </Button>
          </div>
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{t.preview}</span>
          <AccountCard
            className="max-w-80"
            account={{
              appId: account?.appId ?? "new",
              name: name || t.name,
              type,
              logo: formatLogo(brand, network),
              color,
              currency,
              // the edit page passes the account with its balance; a new one shows its opening balance
              balance: account ? ((account as Account & { balance?: number }).balance ?? 0) : (openingBalance ?? 0),
            }}
            format={format}
            label={t.balance}
            typeLabel={types[type]}
            detail={person ? people[person] : null}
          />
        </div>

        <Field id="acc-remarks" label={t.remarks}>
          <Input id="acc-remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={200} />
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
        {account && (
          <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => setAccountActive(account.appId, !account.active))}>
            {account.active ? common.deactivate : common.activate}
          </Button>
        )}
      </SheetFooter>
    </form>
  );
}
