"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxItem, ComboboxList, ComboboxSearch, ComboboxTrigger, ComboboxValue } from "@/components/ui/combobox";

// A Select over a fixed list of choices, the common case in Prime's forms and filters.
// `null` is a real choice ("None", "Any account") when the list has an item for it.
// Given `search`, a list longer than SEARCH_FROM opens with a search box on top (components/ui/combobox.tsx);
// a short one stays a plain select, so a phone does not raise its keyboard for five choices.

export interface Choice<V extends string | null> {
  value: V;
  label: string;
  /** A second, quieter line or tag (a currency, a type). */
  detail?: string;
  /** A small drawing before the label (a category's icon). */
  icon?: React.ReactNode;
}

export interface ChoiceSearchText {
  placeholder: string;
  empty: string;
}

/** From this many choices, a list with `search` text gets the search box. */
export const SEARCH_FROM = 10;

function ChoiceLine({ choice }: { choice: Choice<string | null> }) {
  return (
    <span className="flex w-full items-center justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2">
        {choice.icon}
        <span>{choice.label}</span>
      </span>
      {choice.detail && <span className="text-xs text-muted-foreground">{choice.detail}</span>}
    </span>
  );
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
  search,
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
  /** The search box's texts (common.listSearch); without them the list never gets one. */
  search?: ChoiceSearchText;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
}) {
  if (search && choices.length >= SEARCH_FROM) {
    const selected = choices.find((c) => c.value === value) ?? null;
    return (
      <Combobox<Choice<V>>
        name={name}
        items={choices}
        value={selected}
        onValueChange={(next) => {
          if (next) onValueChange(next.value);
        }}
        itemToStringLabel={(c) => c.label}
        isItemEqualToValue={(a, b) => a.value === b.value}
        disabled={disabled}
      >
        <ComboboxTrigger id={id} className={className ?? "w-full"} {...aria}>
          <span data-placeholder={selected ? undefined : ""} className="flex-1 truncate text-left data-placeholder:text-muted-foreground">
            <ComboboxValue placeholder={placeholder} />
          </span>
        </ComboboxTrigger>
        <ComboboxContent>
          <ComboboxSearch placeholder={search.placeholder} aria-label={search.placeholder} />
          <ComboboxEmpty>{search.empty}</ComboboxEmpty>
          <ComboboxList>
            {(choice: Choice<V>) => (
              <ComboboxItem key={choice.value ?? "__none"} value={choice}>
                <ChoiceLine choice={choice} />
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    );
  }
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
            <ChoiceLine choice={choice} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
