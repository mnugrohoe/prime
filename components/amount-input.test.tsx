import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import { AmountInput } from "./amount-input";

// The amount field on a computer (owner 2026-12-09): digits grouped as they are typed, and the keypad on its
// own sum, put in the field only on ⏎. The phone's full-screen keypad is in e2e/home-entry.spec.ts.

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

  it("changes the field only on Enter, with the keypad's own grouped sum", async () => {
    const { field, onValueChange } = setup();
    const open = () => userEvent.click(screen.getByRole("button", { name: en.common.calculator.open }));
    await open();
    await userEvent.keyboard("12500+7500");
    expect(screen.getByText("12.500+7.500")).toBeTruthy();
    expect((field as HTMLInputElement).value).toBe("");
    expect(onValueChange).not.toHaveBeenCalled();
    // closed without Enter: the field stays as it was
    await userEvent.keyboard("{Escape}");
    expect((field as HTMLInputElement).value).toBe("");
    await open();
    await userEvent.keyboard("12500+7500");
    await userEvent.keyboard("{Enter}");
    expect((field as HTMLInputElement).value).toBe("20.000");
    expect(onValueChange).toHaveBeenLastCalledWith(20000);
  });
});
