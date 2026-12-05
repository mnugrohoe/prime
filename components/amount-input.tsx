"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { CalculatorIcon, CornerDownLeftIcon, DeleteIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { evaluateAmount, formatMoney, type NumberFormat } from "@/lib/money";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";

// The amount field with its calculator (10: 3.2 #2). Two ways to use it:
// - type a sum such as `12.500+7.500`; a quiet `= 20.000` shows under the field while typing, and the
//   sum is worked out when the field loses focus or on Enter;
// - the calculator icon inside the field opens a keypad for the same text; the Enter key (⏎) puts
//   the total in the field. On a desktop the keypad also takes the keyboard (digits, + - * / ( ),
//   Backspace, Enter).
// A half-typed sum is never an error while typing: "not a number" shows only after leaving the field.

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
  /** "This is not a number or a sum." Shown only after leaving the field. */
  invalidText: string;
  /** "= {value}" */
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
  /** True after leaving the field with text that is not a number; cleared by the next change. */
  const [left, setLeft] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const keypadResultId = useId();

  // a new value from outside (reset, edit another row) replaces the text
  if (value !== lastValue) {
    setLastValue(value);
    if (value !== evaluateAmount(text, format)) setText(value === null ? "" : plain(value, format, currency));
  }

  const result = text.trim() === "" ? null : evaluateAmount(text, format);
  const usable = result !== null && (allowNegative || result >= 0);
  const showsSum = usable && OPERATOR.test(text.replace(/^-/, ""));
  const showsError = left && text.trim() !== "" && !usable;
  const sum = usable ? resultText.replace("{value}", plain(result, format, currency)) : "";

  /** New text from typing or the keypad: report the value it stands for, or null. */
  function change(next: string) {
    setText(next);
    setLeft(false);
    const parsed = next.trim() === "" ? null : evaluateAmount(next, format);
    const nextUsable = parsed !== null && (allowNegative || parsed >= 0) ? parsed : null;
    setLastValue(nextUsable);
    onValueChange(nextUsable);
  }

  function commit() {
    if (usable) setText(plain(result, format, currency));
  }

  function applyResult() {
    commit();
    setOpen(false);
  }

  const decimal = format === "id" ? "," : ".";
  const digit = (d: string) => (
    <Key key={d} onPress={() => change(text + d)}>
      {d}
    </Key>
  );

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
          onBlur={() => {
            commit();
            setLeft(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && showsSum) {
              event.preventDefault();
              commit();
            }
          }}
          className={`pr-10 tabular-nums ${className ?? ""}`}
          aria-invalid={aria["aria-invalid"] || showsError || undefined}
          aria-describedby={[aria["aria-describedby"], showsSum || showsError ? hintId : undefined].filter(Boolean).join(" ") || undefined}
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
                if (usable) applyResult();
              }
            }}
          >
            <PopoverTitle className="sr-only">{calculator.title}</PopoverTitle>
            <div className="flex flex-col items-end gap-0.5 rounded-lg bg-muted/60 px-3 py-2">
              <output aria-describedby={keypadResultId} className="min-h-7 w-full truncate text-right font-heading text-xl font-semibold tabular-nums">
                {text || "0"}
              </output>
              <span id={keypadResultId} aria-live="polite" className="min-h-4 text-xs text-muted-foreground tabular-nums">
                {showsSum ? sum : ""}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              <Key label={calculator.clear} onPress={() => change("")} tone="muted">
                C
              </Key>
              <Key label={calculator.backspace} onPress={() => change(text.slice(0, -1))} tone="muted">
                <DeleteIcon />
              </Key>
              <Key label={calculator.divide} onPress={() => change(text + "/")} tone="operator">
                ÷
              </Key>
              <Key label={calculator.times} onPress={() => change(text + "×")} tone="operator">
                ×
              </Key>
              {["7", "8", "9"].map(digit)}
              <Key label={calculator.minus} onPress={() => change(text + "-")} tone="operator">
                −
              </Key>
              {["4", "5", "6"].map(digit)}
              <Key label={calculator.plus} onPress={() => change(text + "+")} tone="operator">
                +
              </Key>
              {["1", "2", "3"].map(digit)}
              <Button
                type="button"
                aria-label={calculator.use}
                disabled={!usable}
                onClick={applyResult}
                className="row-span-2 h-auto min-h-11"
              >
                <CornerDownLeftIcon />
              </Button>
              {digit("0")}
              <Key label={calculator.thousand} onPress={() => change(text + "000")}>
                000
              </Key>
              <Key label={calculator.decimal} onPress={() => change(text + decimal)}>
                {decimal}
              </Key>
            </div>
          </PopoverContent>
        </Popover>
      </div>
      {(showsSum || showsError) && (
        <p id={hintId} aria-live="polite" className={`text-xs tabular-nums ${showsError ? "text-destructive" : "text-muted-foreground"}`}>
          {showsError ? invalidText : sum}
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
