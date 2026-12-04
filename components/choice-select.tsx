"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// A Select over a fixed list of choices, the common case in Prime's forms and filters.
// `null` is a real choice ("None", "Any account") when the list has an item for it.

export interface Choice<V extends string | null> {
  value: V;
  label: string;
  /** A second, quieter line or tag (a currency, a type). */
  detail?: string;
}

export function ChoiceSelect<V extends string | null>({
  id,
  name,
  value,
  onValueChange,
  choices,
  placeholder,
  disabled,
  className,
  ...aria
}: {
  id: string;
  name?: string;
  value: V;
  onValueChange: (value: V) => void;
  choices: Choice<V>[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
}) {
  return (
    <Select
      name={name}
      value={value}
      onValueChange={(next) => onValueChange(next as V)}
      items={choices.map((c) => ({ value: c.value, label: c.label }))}
      disabled={disabled}
    >
      <SelectTrigger id={id} className={className ?? "w-full"} {...aria}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {choices.map((choice) => (
          <SelectItem key={choice.value ?? "__none"} value={choice.value}>
            <span className="flex w-full items-center justify-between gap-3">
              <span>{choice.label}</span>
              {choice.detail && <span className="text-xs text-muted-foreground">{choice.detail}</span>}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
