"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { evaluateAmount, formatMoney, type NumberFormat } from "@/lib/money";
import type { Currency } from "@/lib/domain";

// The amount field with its calculator (10: 3.2 #2): a sum such as `12.500+7.500` is worked out
// when the field loses focus or on Enter, and the result is shown under it while typing.

const OPERATOR = /[-+*/()x×:]/;

/** Grouped digits for the field itself, without the currency sign. */
function plain(value: number, format: NumberFormat, currency: Currency): string {
  return formatMoney(value, currency, format).replace(/^-?(Rp\s|\$)/, value < 0 ? "-" : "");
}

export function AmountInput({
  id,
  name,
  value,
  onValueChange,
  currency,
  format,
  allowNegative = false,
  invalidText,
  resultText,
  className,
  placeholder,
  ...aria
}: {
  id: string;
  name?: string;
  value: number | null;
  onValueChange: (value: number | null) => void;
  currency: Currency;
  format: NumberFormat;
  allowNegative?: boolean;
  /** "This is not a number or a sum." */
  invalidText: string;
  /** "Equals {value}" */
  resultText: string;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [text, setText] = useState(value === null ? "" : plain(value, format, currency));
  const [lastValue, setLastValue] = useState(value);
  const previewId = useId();

  // a new value from outside (reset, edit another row) replaces the text
  if (value !== lastValue) {
    setLastValue(value);
    if (value !== evaluateAmount(text, format)) setText(value === null ? "" : plain(value, format, currency));
  }

  const result = text.trim() === "" ? null : evaluateAmount(text, format);
  const invalid = text.trim() !== "" && (result === null || (!allowNegative && result < 0));
  const showsSum = !invalid && result !== null && OPERATOR.test(text.replace(/^-/, ""));

  function commit() {
    if (invalid || result === null) return;
    setText(plain(result, format, currency));
  }

  return (
    <div className="flex flex-col gap-1">
      <Input
        id={id}
        name={name}
        inputMode="decimal"
        autoComplete="off"
        value={text}
        placeholder={placeholder}
        aria-label={aria["aria-label"]}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const parsed = next.trim() === "" ? null : evaluateAmount(next, format);
          const usable = parsed !== null && (allowNegative || parsed >= 0) ? parsed : null;
          setLastValue(usable);
          onValueChange(usable);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter" && showsSum) {
            event.preventDefault();
            commit();
          }
        }}
        className={`tabular-nums ${className ?? ""}`}
        aria-invalid={aria["aria-invalid"] || invalid || undefined}
        aria-describedby={[aria["aria-describedby"], showsSum || invalid ? previewId : undefined].filter(Boolean).join(" ") || undefined}
      />
      {(showsSum || invalid) && (
        <p id={previewId} aria-live="polite" className={`text-xs tabular-nums ${invalid ? "text-destructive" : "text-muted-foreground"}`}>
          {invalid ? invalidText : resultText.replace("{value}", formatMoney(result!, currency, format))}
        </p>
      )}
    </div>
  );
}
