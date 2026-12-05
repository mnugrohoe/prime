"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { CalculatorIcon, DeleteIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { evaluateAmount, formatMoney, type NumberFormat } from "@/lib/money";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";

// The amount field with its calculator (10: 3.2 #2). Two ways to use it:
// - type a sum such as `12.500+7.500`; it is worked out when the field loses focus or on Enter, and
//   the result shows under the field while typing;
// - the calculator icon inside the field opens a keypad for the same text. "Use result" puts the
//   total in the field. On a desktop the keypad also takes the keyboard (digits, + - * / ( ),
//   Backspace, Enter).

const OPERATOR = /[-+*/()x×:]/;
/** Keys the keypad accepts from a physical keyboard, as typed into the text. */
const TYPED = /^[0-9+\-*/():.,x]$/;

export type CalculatorText = Messages["common"]["calculator"];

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
  calculator,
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
  /** Labels of the keypad (`common.calculator`). */
  calculator: CalculatorText;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [text, setText] = useState(value === null ? "" : plain(value, format, currency));
  const [lastValue, setLastValue] = useState(value);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const previewId = useId();
  const keypadResultId = useId();

  // a new value from outside (reset, edit another row) replaces the text
  if (value !== lastValue) {
    setLastValue(value);
    if (value !== evaluateAmount(text, format)) setText(value === null ? "" : plain(value, format, currency));
  }

  const result = text.trim() === "" ? null : evaluateAmount(text, format);
  const invalid = text.trim() !== "" && (result === null || (!allowNegative && result < 0));
  const showsSum = !invalid && result !== null && OPERATOR.test(text.replace(/^-/, ""));

  /** New text from typing or the keypad: report the value it stands for, or null. */
  function change(next: string) {
    setText(next);
    const parsed = next.trim() === "" ? null : evaluateAmount(next, format);
    const usable = parsed !== null && (allowNegative || parsed >= 0) ? parsed : null;
    setLastValue(usable);
    onValueChange(usable);
  }

  function commit() {
    if (invalid || result === null) return;
    setText(plain(result, format, currency));
  }

  function applyResult() {
    commit();
    setOpen(false);
  }

  const decimal = format === "id" ? "," : ".";
  const preview = invalid ? invalidText : result === null ? "" : resultText.replace("{value}", formatMoney(result, currency, format));

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <Input
          ref={inputRef}
          id={id}
          name={name}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          aria-label={aria["aria-label"]}
          onChange={(event) => change(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter" && showsSum) {
              event.preventDefault();
              commit();
            }
          }}
          className={`pr-10 tabular-nums ${className ?? ""}`}
          aria-invalid={aria["aria-invalid"] || invalid || undefined}
          aria-describedby={[aria["aria-describedby"], showsSum || invalid ? previewId : undefined].filter(Boolean).join(" ") || undefined}
        />
        <Popover open={open} onOpenChange={setOpen}>
          {/* 36 px inside the field; the ::after area makes the tap target 44 px (R-03). */}
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={calculator.open}
                className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground after:absolute after:-inset-1.5 hover:text-foreground aria-expanded:text-foreground"
              />
            }
          >
            <CalculatorIcon />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-72 gap-3"
            finalFocus={inputRef}
            onKeyDown={(event) => {
              if (event.ctrlKey || event.metaKey || event.altKey) return;
              if (TYPED.test(event.key)) {
                event.preventDefault();
                change(text + (event.key === "*" ? "×" : event.key));
              } else if (event.key === "Backspace") {
                event.preventDefault();
                change(text.slice(0, -1));
              } else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
                event.preventDefault();
                if (!invalid && result !== null) applyResult();
              }
            }}
          >
            <PopoverTitle className="sr-only">{calculator.title}</PopoverTitle>
            <div className="flex flex-col items-end gap-0.5 rounded-lg bg-muted/60 px-3 py-2">
              <output aria-describedby={keypadResultId} className="min-h-7 w-full truncate text-right font-heading text-xl font-semibold tabular-nums">
                {text || "0"}
              </output>
              <span id={keypadResultId} aria-live="polite" className={`min-h-4 text-xs tabular-nums ${invalid ? "text-destructive" : "text-muted-foreground"}`}>
                {showsSum || invalid ? preview : ""}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              <Key label={calculator.clear} onPress={() => change("")} tone="muted">
                C
              </Key>
              <Key label={calculator.openBracket} onPress={() => change(text + "(")} tone="muted">
                (
              </Key>
              <Key label={calculator.closeBracket} onPress={() => change(text + ")")} tone="muted">
                )
              </Key>
              <Key label={calculator.divide} onPress={() => change(text + "/")} tone="operator">
                ÷
              </Key>
              {["7", "8", "9"].map((d) => (
                <Key key={d} onPress={() => change(text + d)}>
                  {d}
                </Key>
              ))}
              <Key label={calculator.times} onPress={() => change(text + "×")} tone="operator">
                ×
              </Key>
              {["4", "5", "6"].map((d) => (
                <Key key={d} onPress={() => change(text + d)}>
                  {d}
                </Key>
              ))}
              <Key label={calculator.minus} onPress={() => change(text + "-")} tone="operator">
                −
              </Key>
              {["1", "2", "3"].map((d) => (
                <Key key={d} onPress={() => change(text + d)}>
                  {d}
                </Key>
              ))}
              <Key label={calculator.plus} onPress={() => change(text + "+")} tone="operator">
                +
              </Key>
              <Key onPress={() => change(text + "0")}>0</Key>
              <Key label={calculator.thousand} onPress={() => change(text + "000")}>
                000
              </Key>
              <Key label={calculator.decimal} onPress={() => change(text + decimal)}>
                {decimal}
              </Key>
              <Key label={calculator.backspace} onPress={() => change(text.slice(0, -1))} tone="muted">
                <DeleteIcon />
              </Key>
            </div>
            <Button type="button" className="h-11" disabled={invalid || result === null} onClick={applyResult}>
              {calculator.use}
              {result !== null && !invalid ? <span className="tabular-nums">{formatMoney(result, currency, format)}</span> : null}
            </Button>
          </PopoverContent>
        </Popover>
      </div>
      {(showsSum || invalid) && (
        <p id={previewId} aria-live="polite" className={`text-xs tabular-nums ${invalid ? "text-destructive" : "text-muted-foreground"}`}>
          {preview}
        </p>
      )}
    </div>
  );
}

/** One keypad key: 44 px high, with a spoken name when the face is a symbol. */
function Key({
  children,
  label,
  onPress,
  tone = "digit",
}: {
  children: ReactNode;
  label?: string;
  onPress: () => void;
  tone?: "digit" | "operator" | "muted";
}) {
  const variant = tone === "operator" ? "secondary" : tone === "muted" ? "ghost" : "outline";
  return (
    <Button type="button" variant={variant} aria-label={label} onClick={onPress} className="h-11 text-base tabular-nums">
      {children}
    </Button>
  );
}
