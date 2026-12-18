"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { CalculatorIcon, CornerDownLeftIcon, DeleteIcon } from "lucide-react";
import { cn } from "cn";
import { useDevice } from "@/components/device";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { evaluateAmount, formatMoney, groupTyped, type NumberFormat } from "@/lib/money";
import type { Currency } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";

// The amount field with its calculator (10: 3.2 #2). Two ways to use it:
// - type a sum such as `12.500+7.500`; a quiet `= 20.000` shows under the field while typing, and the
//   sum is worked out when the field loses focus or on Enter;
// - the calculator icon inside the field opens a keypad for the same text; the Enter key (⏎) puts
//   the total in the field. On a desktop the keypad also takes the keyboard (digits, + - * / ( ),
//   Backspace, Enter).
// A half-typed sum is never an error while typing: "not a number" shows only after leaving the field.
// On a phone (owner 2026-12-08, audit 011) a tap on the field opens the keypad full screen instead of the
// system keyboard: big keys, the sum worked out live under it, and ⏎ puts the total in the field.
// Like a desk calculator (owner 2026-12-09): the keypad works on its own sum, its digits grouped as they
// are typed (groupTyped). The field and the amount change only on ⏎, with the total; closing the keypad
// any other way leaves the field as it was.

const OPERATOR = /[-+*/()x×:]/;
/** Keys the keypad accepts from a physical keyboard, as typed into the text. */
const TYPED = /^[0-9+\-*/():.,x]$/;

export type CalculatorText = Messages["common"]["calculator"];

/** The currency's short sign ("Rp", "$"), shown before a hero amount. */
function currencySign(currency: Currency): string {
  return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((part) => part.type === "currency")?.value ?? currency;
}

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
  hero = false,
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
  /**
   * The form's one main number (the add sheet's amount, redesign stage 4): large, with the currency sign
   * before it, since it is the one field always typed.
   */
  hero?: boolean;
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

  /** Typed in the field: its numbers grouped again as they grow (lib/money.ts groupTyped). */
  function typed(next: string) {
    change(groupTyped(next, format));
  }

  // the keypad's own sum (owner 2026-12-09: "calc only change input state when enter press")
  const [draft, setDraft] = useState("");
  const draftResult = draft.trim() === "" ? null : evaluateAmount(draft, format);
  const draftUsable = draftResult !== null && (allowNegative || draftResult >= 0);
  const pressed = (next: string) => setDraft(groupTyped(next, format));

  /** Opens the keypad on what the field holds; closing it without ⏎ changes nothing. */
  function openKeypad(next: boolean) {
    if (next) setDraft(text);
    setOpen(next);
  }

  function commit() {
    if (usable) setText(plain(result, format, currency));
  }

  /** ⏎: the keypad's total goes into the field and the amount. */
  function applyResult() {
    if (!draftUsable) return;
    change(plain(draftResult, format, currency));
    setOpen(false);
  }

  const phone = useDevice() === "phone";
  const keypad = (big: boolean) => (
    <Keypad
      text={draft}
      sum={draftUsable ? resultText.replace("{value}", plain(draftResult, format, currency)) : ""}
      usable={draftUsable}
      format={format}
      calculator={calculator}
      resultId={keypadResultId}
      change={pressed}
      apply={applyResult}
      big={big}
    />
  );

  const heroClass = hero ? "h-14 pl-12 font-heading text-2xl font-semibold md:text-2xl" : "";
  const sign = hero ? (
    <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base font-medium text-muted-foreground">
      {currencySign(currency)}
    </span>
  ) : null;

  if (phone)
    return (
      <div className="flex flex-col gap-1">
        <div className="relative">
          <Input
            ref={inputRef}
            id={id}
            name={name}
            readOnly
            // a tap opens the full-screen keypad; the system keyboard stays down
            inputMode="none"
            value={text}
            placeholder={placeholder}
            aria-label={aria["aria-label"]}
            aria-haspopup="dialog"
            onClick={() => openKeypad(true)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openKeypad(true);
              }
            }}
            className={cn("cursor-pointer pr-10 tabular-nums", heroClass, className)}
            aria-invalid={aria["aria-invalid"] || showsError || undefined}
            aria-describedby={aria["aria-describedby"]}
          />
          {sign}
          <CalculatorIcon aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
        </div>
        <Dialog
          open={open}
          onOpenChange={openKeypad}
        >
          <DialogContent
            closeLabel={calculator.close}
            finalFocus={inputRef}
            className="inset-0 top-0 left-0 h-svh max-h-none w-full max-w-none translate-x-0 translate-y-0 justify-end gap-3 rounded-none p-4 pt-14 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            <DialogTitle className="absolute top-4 left-4">{aria["aria-label"] ?? calculator.title}</DialogTitle>
            {keypad(true)}
          </DialogContent>
        </Dialog>
      </div>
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
          // grouped while typing at the end; an edit in the middle keeps the caret where it is
          onChange={(event) => {
            const next = event.target.value;
            if (event.target.selectionStart === next.length) typed(next);
            else change(next);
          }}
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
          className={cn("pr-10 tabular-nums", heroClass, className)}
          aria-invalid={aria["aria-invalid"] || showsError || undefined}
          aria-describedby={[aria["aria-describedby"], showsSum || showsError ? hintId : undefined].filter(Boolean).join(" ") || undefined}
        />
        {sign}
        <Popover
          open={open}
          onOpenChange={openKeypad}
        >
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
                // either mark is the decimal key, as on a calculator; the thousands marks come by themselves
                const key = event.key === "*" ? "×" : event.key === "." || event.key === "," ? (format === "id" ? "," : ".") : event.key;
                pressed(draft + key);
              } else if (event.key === "Backspace") {
                event.preventDefault();
                pressed(draft.slice(0, -1));
              } else if (event.key === "Enter") {
                // Enter is always ⏎, as on a calculator, even on a focused key (focus opens on C); Space presses a key
                event.preventDefault();
                applyResult();
              }
            }}
          >
            <PopoverTitle className="sr-only">{calculator.title}</PopoverTitle>
            {keypad(false)}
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

/** The display and the keys, in the popover (computer) or full screen (phone, `big`). */
function Keypad({
  text,
  sum,
  usable,
  format,
  calculator,
  resultId,
  change,
  apply,
  big,
}: {
  text: string;
  /** "= 20.000" while the text is a sum, or always on a phone (worked out live). */
  sum: string;
  usable: boolean;
  format: NumberFormat;
  calculator: CalculatorText;
  resultId: string;
  change: (next: string) => void;
  apply: () => void;
  big: boolean;
}) {
  const decimal = format === "id" ? "," : ".";
  const key = (props: Omit<React.ComponentProps<typeof Key>, "big">) => <Key {...props} big={big} />;
  const digit = (d: string) => (
    <Key key={d} big={big} onPress={() => change(text + d)}>
      {d}
    </Key>
  );
  return (
    <>
      <div className={cn("flex flex-col items-end gap-0.5 rounded-lg bg-muted/60 px-3 py-2", big && "gap-1 px-4 py-4")}>
        <output
          aria-describedby={resultId}
          className={cn("min-h-7 w-full truncate text-right font-heading text-xl font-semibold tabular-nums", big && "min-h-10 text-3xl")}
        >
          {text || "0"}
        </output>
        <span id={resultId} aria-live="polite" className={cn("min-h-4 text-xs text-muted-foreground tabular-nums", big && "min-h-6 text-base")}>
          {sum}
        </span>
      </div>
      <div className={cn("grid grid-cols-4 gap-1.5", big && "gap-2")}>
        {key({ label: calculator.clear, onPress: () => change(""), tone: "muted", children: "C" })}
        {key({ label: calculator.backspace, onPress: () => change(text.slice(0, -1)), tone: "muted", children: <DeleteIcon /> })}
        {key({ label: calculator.divide, onPress: () => change(text + "/"), tone: "operator", children: "÷" })}
        {key({ label: calculator.times, onPress: () => change(text + "×"), tone: "operator", children: "×" })}
        {["7", "8", "9"].map(digit)}
        {key({ label: calculator.minus, onPress: () => change(text + "-"), tone: "operator", children: "−" })}
        {["4", "5", "6"].map(digit)}
        {key({ label: calculator.plus, onPress: () => change(text + "+"), tone: "operator", children: "+" })}
        {["1", "2", "3"].map(digit)}
        <Button type="button" aria-label={calculator.use} disabled={!usable} onClick={apply} className="row-span-2 h-auto min-h-11">
          <CornerDownLeftIcon />
        </Button>
        {digit("0")}
        {key({ label: calculator.thousand, onPress: () => change(text + "000"), children: "000" })}
        {key({ label: calculator.decimal, onPress: () => change(text + decimal), children: decimal })}
      </div>
    </>
  );
}

/** One keypad key: 44 px high (64 px full screen), with a spoken name when the face is a symbol. */
function Key({
  children,
  label,
  onPress,
  tone = "digit",
  big = false,
}: {
  children: ReactNode;
  label?: string;
  onPress: () => void;
  tone?: "digit" | "operator" | "muted";
  big?: boolean;
}) {
  const variant = tone === "operator" ? "secondary" : tone === "muted" ? "ghost" : "outline";
  return (
    <Button type="button" variant={variant} aria-label={label} onClick={onPress} className={cn("h-11 text-base tabular-nums", big && "h-16 text-2xl")}>
      {children}
    </Button>
  );
}
