"use client";

import { useState } from "react";
import { CoinsIcon, UserIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { AmountInput } from "@/components/amount-input";
import { PasswordInput } from "@/components/password-input";
import { ChoiceSelect } from "@/components/choice-select";
import { DateField } from "@/components/date-field";
import { DateRangeField } from "@/components/date-range-field";
import { ColorPicker } from "@/components/reui/color-picker";
import { FacetFilter, RangeFilter } from "@/components/facet-filter";
import { WholeNumberField } from "@/components/whole-number-field";
import type { DayRange } from "@/components/date-range.rules";
import { intlLocales } from "@/lib/i18n/config";
import { describedBy, Field } from "@/components/form-field";
import { Specimen } from "./design-system-specimen";
import type { ShowcaseText, Demo } from "./design-system-showcase";

// Specimens: inputs, selects, amounts and choices (split from design-system-showcase.tsx).

export function Inputs({ text }: { text: ShowcaseText }) {
  const d = text.t.demo;
  const [color, setColor] = useState("");
  const [dsNumber, setDsNumber] = useState<number | null>(25);
  const [range, setRange] = useState<DayRange | null>({ from: "2026-11-01", to: "2026-11-30" });
  const [day, setDay] = useState("2026-11-23");
  const [month, setMonth] = useState("2026-11");
  return (
    <Specimen name={d.specimens.inputInField} file="components/form-field.tsx" className="grid items-start gap-4 sm:grid-cols-3">
      <Field id="ds-desc" label={text.tx.description} hint={d.descriptionHint}>
        <Input id="ds-desc" placeholder="Indomaret" {...describedBy("ds-desc", undefined, d.descriptionHint)} />
      </Field>
      <Field id="ds-date" label={text.tx.date}>
        <DateField id="ds-date" value={day} onChange={setDay} locale={intlLocales[text.tabBar.locale]} common={text.common} />
      </Field>
      <Field id="ds-month" label={d.monthField}>
        <DateField id="ds-month" period="month" value={month} onChange={setMonth} locale={intlLocales[text.tabBar.locale]} common={text.common} />
      </Field>
      {/* components/date-range-field.tsx: ReUI's date selector in a popover, a bottom drawer on a phone */}
      <Field id="ds-range" label={d.dateRange}>
        <DateRangeField
          id="ds-range"
          value={range}
          onChange={setRange}
          locale={intlLocales[text.tabBar.locale]}
          text={text.common.dateRange}
          cancelText={text.common.cancel}
          clearLabel={text.tx.filters.allTime}
        />
      </Field>
      {/* components/whole-number-field.tsx on reui/number-field: a whole number in a range, with − and + */}
      <Field id="ds-number" label={d.numberField}>
        <WholeNumberField id="ds-number" label={d.numberField} value={dsNumber} onChange={setDsNumber} min={1} max={31} common={text.common} />
      </Field>
      {/* components/reui/color-picker.tsx: square, hue, hex and suggestions (an account's card color) */}
      <Field id="ds-color" label={d.colorField}>
        <ColorPicker
          id="ds-color"
          value={color}
          fallback="#0060AF"
          onChange={setColor}
          swatches={[
            { value: "#0060AF", label: "Blue" },
            { value: "#0B6B6E", label: "Teal" },
            { value: "#B5121B", label: "Red" },
            { value: "#FDB813", label: "Yellow" },
          ]}
          text={text.common.colorPicker}
          className="w-36"
        />
      </Field>
      <Field id="ds-err" label={d.username} error={d.usernameTaken}>
        <Input id="ds-err" defaultValue="admin" {...describedBy("ds-err", d.usernameTaken)} />
      </Field>
      <Field id="ds-disabled" label={d.disabled}>
        <Input id="ds-disabled" disabled defaultValue="Opening Balance" />
      </Field>
      <Field id="ds-search" label={d.search}>
        <Input id="ds-search" type="search" placeholder={text.tx.filters.search} />
      </Field>
      {/* components/password-input.tsx: InputGroup with a show and hide button */}
      <Field id="ds-password" label={d.password}>
        <PasswordInput
          id="ds-password"
          defaultValue="rahasia123"
          showLabel={text.common.showPassword}
          hideLabel={text.common.hidePassword}
        />
      </Field>
    </Specimen>
  );
}

export function Selects({ text }: { text: ShowcaseText }) {
  const d = text.t.demo;
  const [account, setAccount] = useState<string | null>("mandiri");
  const [person, setPerson] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [people, setPeople] = useState<string[]>(["Suami"]);
  const [range, setRange] = useState<[number | null, number | null]>([null, null]);
  const c = text.tx.filters.chips;
  return (
    <>
    <Specimen name="ChoiceSelect" file="components/choice-select.tsx" className="grid items-start gap-4 sm:grid-cols-3">
      <Field id="ds-account" label={text.tx.account}>
        <ChoiceSelect
          id="ds-account"
          value={account}
          onValueChange={setAccount}
          choices={[
            { value: "mandiri", label: "Mandiri", detail: "IDR" },
            { value: "cash", label: "Cash Suami", detail: "IDR" },
            { value: "cimb-usd", label: "CIMB USD", detail: "USD" },
          ]}
        />
      </Field>
      <Field id="ds-person" label={text.tx.person}>
        <ChoiceSelect
          id="ds-person"
          value={person}
          onValueChange={setPerson}
          choices={[
            { value: null, label: text.tx.filters.anyPerson },
            ...(["Suami", "Istri", "Bersama", "Kids"] as const).map((p) => ({ value: p, label: text.people[p] })),
          ]}
        />
      </Field>
      {/* ten choices or more, with search text: a search box on top (components/ui/combobox.tsx) */}
      <Field id="ds-category" label={text.tx.category}>
        <ChoiceSelect
          id="ds-category"
          value={category}
          onValueChange={setCategory}
          search={text.common.listSearch}
          choices={[
            { value: null, label: text.tx.filters.anyCategory },
            ...["Belanja", "Makan", "Bensin", "Listrik", "Air", "Internet", "Pulsa", "Parkir", "Sekolah", "Obat", "Gaji"].map((n) => ({ value: n, label: n })),
          ]}
        />
      </Field>
      <Field id="ds-select-off" label={d.disabled}>
        <ChoiceSelect id="ds-select-off" value="IDR" onValueChange={() => {}} disabled choices={[{ value: "IDR", label: "IDR" }]} />
      </Field>
    </Specimen>
    {/* components/facet-filter.tsx: the Transactions filters, a checklist per field (owner 2026-12-17) */}
    <Specimen name={d.specimens.filterChips} file="components/facet-filter.tsx" className="flex flex-wrap gap-2">
      <FacetFilter label={text.tx.filters.person} icon={<UserIcon />} options={(["Suami", "Istri", "Bersama", "Kids"] as const).map((p) => ({ value: p, label: text.people[p] }))} selected={people} onChange={setPeople} text={{ search: c.searchOptions, selectAll: c.selectAll, clear: c.clear, empty: c.empty }} />
      <RangeFilter label={text.tx.filters.amount} icon={<CoinsIcon />} min={range[0]} max={range[1]} onChange={(min, max) => setRange([min, max])} text={{ from: text.tx.filters.minAmount, to: text.tx.filters.maxAmount, clear: c.clear, apply: c.apply }} format={(v) => String(v)} />
    </Specimen>
    </>
  );
}

export function Amounts({ text }: { text: ShowcaseText }) {
  const { common } = text;
  const d = text.t.demo;
  const [idr, setIdr] = useState<number | null>(45000);
  const [usd, setUsd] = useState<number | null>(null);
  return (
    <Specimen name="AmountInput" file="components/amount-input.tsx" className="grid items-start gap-4 sm:grid-cols-2">
      <Field id="ds-amount" label={d.amountIdr} hint={common.calculatorHint}>
        <AmountInput
          id="ds-amount"
          value={idr}
          onValueChange={setIdr}
          currency="IDR"
          format="id"
          invalidText={common.calculatorInvalid}
          resultText={common.calculatorResult}
          calculator={common.calculator}
          aria-describedby="ds-amount-hint"
        />
      </Field>
      <Field id="ds-usd" label={d.amountUsd}>
        <AmountInput
          id="ds-usd"
          value={usd}
          onValueChange={setUsd}
          currency="USD"
          format="en"
          placeholder="100+20.50"
          invalidText={common.calculatorInvalid}
          resultText={common.calculatorResult}
          calculator={common.calculator}
        />
      </Field>
    </Specimen>
  );
}

export function Choices({ d }: { d: Demo }) {
  const [on, setOn] = useState(true);
  return (
    <Specimen name="Switch, Checkbox" file="components/ui/switch.tsx">
      <label className="flex items-center gap-2 text-sm">
        <Switch checked={on} onCheckedChange={setOn} /> {d.countInReports}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Switch size="sm" defaultChecked /> {d.small}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Switch disabled /> {d.disabled}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox defaultChecked /> {d.categories.groceries}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox /> {d.categories.fuel}
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox indeterminate /> {d.someSelected}
      </label>
    </Specimen>
  );
}
