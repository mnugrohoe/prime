"use client";

import { useState, useTransition } from "react";
import { MonitorIcon, SmartphoneIcon, MonitorSmartphoneIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Messages } from "@/lib/i18n/messages";
import { saveDevicePreference } from "./settings.actions";

// Settings → Profile: phone or desktop layout on this device (DESIGN.md §5). Automatic reads the
// device; a pinned choice helps an iPad, which reports itself as a Mac, or a phone in desktop mode.

const choices = ["auto", "phone", "desktop"] as const;
type Choice = (typeof choices)[number];

export function DeviceChoice({ value, t }: { value: Choice; t: Messages["settings"]["device"] }) {
  const router = useRouter();
  const [current, setCurrent] = useState<Choice>(value);
  const [pending, start] = useTransition();
  const icons = { auto: <MonitorSmartphoneIcon />, phone: <SmartphoneIcon />, desktop: <MonitorIcon /> };
  return (
    <ToggleGroup
      value={[current]}
      onValueChange={(next: string[]) => {
        const picked = next[0] as Choice | undefined;
        if (!picked || picked === current) return;
        setCurrent(picked);
        start(async () => {
          // no toast: the screen changes at once, and a toast covered the control (audit 2026-12-17 N10)
          await saveDevicePreference(picked);
          router.refresh();
        });
      }}
      aria-label={t.title}
      variant="outline"
      disabled={pending}
      className="self-start"
    >
      {choices.map((choice) => (
        <ToggleGroupItem key={choice} value={choice} className="h-11 px-3 md:h-9">
          {icons[choice]} {t[choice]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
