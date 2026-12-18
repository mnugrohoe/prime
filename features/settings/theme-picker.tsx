"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { CheckIcon, MoonIcon, MonitorIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "cn";
import { ACCENTS, BASES, DEFAULT_ACCENT, DEFAULT_BASE, THEME_EVENT, accentHue, applyTheme, baseSwatch, savedTheme, type Accent, type Base } from "@/lib/theme";
import type { Messages } from "@/lib/i18n/messages";

// Settings → Theme (owner 2026-12-18, UX-T1): light, dark or the device's own; an accent colour; and a base for the
// background and text. Kept on this device (lib/theme.ts); the change shows at once.

type Text = Messages["settings"]["theme"];

const subscribe = (notify: () => void) => {
  window.addEventListener(THEME_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(THEME_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
};
const snapshot = () => {
  const { accent, base } = savedTheme();
  return `${accent}|${base}`;
};
const serverSnapshot = () => `${DEFAULT_ACCENT}|${DEFAULT_BASE}`;

export function ThemePicker({ t }: { t: Text }) {
  const { theme, setTheme } = useTheme();
  // the saved choice, read after hydration so the server's default and the first client render agree
  const [accent, base] = useSyncExternalStore(subscribe, snapshot, serverSnapshot).split("|") as [Accent, Base];
  const ready = useSyncExternalStore(() => () => undefined, () => true, () => false);
  const pick = (nextAccent: Accent, nextBase: Base) => applyTheme(nextAccent, nextBase);
  const modes = [
    { key: "light", icon: <SunIcon />, label: t.light },
    { key: "dark", icon: <MoonIcon />, label: t.dark },
    { key: "system", icon: <MonitorIcon />, label: t.auto },
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="theme-mode" className="flex flex-col gap-2">
        <h2 id="theme-mode" className="text-sm font-medium">
          {t.mode}
        </h2>
        <ToggleGroup
          value={[ready ? (theme ?? "system") : "system"]}
          onValueChange={(next: string[]) => next[0] && setTheme(next[0])}
          aria-labelledby="theme-mode"
          variant="outline"
          className="self-start"
        >
          {modes.map((mode) => (
            <ToggleGroupItem key={mode.key} value={mode.key} className="h-11 px-3 md:h-9">
              {mode.icon} {mode.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </section>

      <section aria-labelledby="theme-accent" className="flex flex-col gap-2">
        <h2 id="theme-accent" className="text-sm font-medium">
          {t.accent}
        </h2>
        <div role="radiogroup" aria-labelledby="theme-accent" className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {ACCENTS.map((name) => (
            <Swatch
              key={name}
              label={t.accents[name]}
              checked={ready && accent === name}
              onPick={() => pick(name, base)}
              style={{ background: `oklch(0.58 0.14 ${accentHue[name]})` }}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="theme-base" className="flex flex-col gap-2">
        <h2 id="theme-base" className="text-sm font-medium">
          {t.base}
        </h2>
        <div role="radiogroup" aria-labelledby="theme-base" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {BASES.map((name) => {
            const { hue, chroma } = baseSwatch[name];
            return (
              <Swatch
                key={name}
                label={t.bases[name]}
                checked={ready && base === name}
                onPick={() => pick(accent, name)}
                style={{ background: `linear-gradient(135deg, oklch(0.985 ${chroma} ${hue}) 50%, oklch(0.25 ${chroma * 1.5} ${hue}) 50%)` }}
              />
            );
          })}
        </div>
      </section>

      <Button type="button" variant="outline" className="self-start" onClick={() => pick(DEFAULT_ACCENT, DEFAULT_BASE)}>
        {t.reset}
      </Button>
    </div>
  );
}

function Swatch({ label, checked, onPick, style }: { label: string; checked: boolean; onPick: () => void; style: React.CSSProperties }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onPick}
      className={cn(
        "flex min-h-16 flex-col items-center gap-1.5 rounded-xl border bg-card shadow-card p-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
        checked && "border-primary ring-1 ring-primary",
      )}
    >
      <span className="flex size-8 items-center justify-center rounded-full border text-white" style={style}>
        {checked && <CheckIcon aria-hidden className="size-4 text-white mix-blend-difference" />}
      </span>
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}
