"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";

// A password field with a show and hide button inside it (owner, 2026-12-05), for the login, the reset
// and change-password forms and the Members screen. The button is named "Show password"
// and aria-pressed says whether it is showing; the tooltip text follows the state. Hidden again after every form reset (remount).

export function PasswordInput({
  showLabel,
  hideLabel,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type"> & { showLabel: string; hideLabel: string }) {
  const [shown, setShown] = useState(false);
  return (
    <InputGroup className={className} data-disabled={props.disabled ? "true" : undefined}>
      <InputGroupInput type={shown ? "text" : "password"} {...props} />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-sm"
          // a 44 px touch area around the 32 px button (DESIGN.md §10)
          className="relative after:absolute after:-inset-1.5"
          // one name, pressed or not: a screen reader hears "Show password, pressed"
          aria-label={showLabel}
          aria-pressed={shown}
          title={shown ? hideLabel : showLabel}
          disabled={props.disabled}
          onClick={() => setShown((on) => !on)}
        >
          {shown ? <EyeOffIcon /> : <EyeIcon />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
