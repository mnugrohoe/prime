import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import { AmountInput } from "./amount-input";

// The amount field on a computer (owner 2026-12-09): digits grouped as they are typed, the amount reported
// at every key, and the keypad's total kept when it closes without ⏎. The phone's full-screen keypad is in e2e.

afterEach(cleanup);

function Holder({ onValueChange }: { onValueChange: (value: number | null) => void }) {
  const [value, setValue] = useState<number | null>(null);
  return (
    <AmountInput
      id="amount"
      aria-label="Amount"
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
      currency="IDR"
      format="id"
      invalidText="Not a number"
      resultText="= {value}"
      calculator={en.common.calculator}
    />
  );
}

function setup() {
  const onValueChange = vi.fn();
  render(<Holder onValueChange={onValueChange} />);
  return { onValueChange, field: screen.getByRole("textbox", { name: "Amount" }) };
}

describe("AmountInput", () => {
  it("groups the digits while typing and reports each value", async () => {
    const { field, onValueChange } = setup();
    await userEvent.type(field, "1250000");
    expect((field as HTMLInputElement).value).toBe("1.250.000");
    expect(onValueChange).toHaveBeenLastCalledWith(1250000);
  });

  it("works the keypad like a calculator and keeps the total when it closes", async () => {
    const { field, onValueChange } = setup();
    await userEvent.click(screen.getByRole("button", { name: en.common.calculator.open }));
    await userEvent.keyboard("12500+7500");
    expect((field as HTMLInputElement).value).toBe("12.500+7.500");
    expect(onValueChange).toHaveBeenLastCalledWith(20000);
    await userEvent.keyboard("{Escape}");
    expect((field as HTMLInputElement).value).toBe("20.000");
  });
});
