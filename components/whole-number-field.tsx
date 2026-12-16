"use client";

import { NumberField, NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput } from "@/components/reui/number-field";

/** A whole number in a small range, with − and + beside it. `null` is an empty field. */
export function WholeNumberField({ id, label, value, onChange, min, max, common, ...described }: {
  id: string;
  /** Names the two buttons ("Lower …", "Raise …"). */
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min: number;
  max: number;
  common: { lowerField: string; raiseField: string };
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  return (
    <NumberField id={id} value={value} onValueChange={onChange} min={min} max={max} step={1} format={{ maximumFractionDigits: 0 }}>
      <NumberFieldGroup>
        <NumberFieldDecrement aria-label={common.lowerField.replace("{field}", label)} />
        <NumberFieldInput {...described} />
        <NumberFieldIncrement aria-label={common.raiseField.replace("{field}", label)} />
      </NumberFieldGroup>
    </NumberField>
  );
}
