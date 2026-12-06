"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { hexToHsv, hsvToHex, inkOn, normalizeHex, type Hsv } from "./color-picker.rules";

// ReUI color picker (free, MIT), adapted to Prime (owner 2026-12-07: ReUI where it does more than the
// shadcn set, which has no color picker; the native <input type=color> looks different in every browser
// and has no presets). Kept: the saturation and brightness area, the hue slider, a hex field and preset
// swatches, with ReUI's keyboard model (arrows step 1, Shift 10, Page and Home/End; swatches are one tab
// stop moved with arrows). Purged: alpha, the hue wheel, RGB/HSL/HSB/OKLCH fields and their math, CSS
// color parsing, the eye dropper, copy, clear, form fields and reset, the inline panel and the generic
// English color names (labels come from messages). Value: "#RRGGBB" or "" (none picked).

export interface ColorPickerText {
  /** Names the popup. */
  dialog: string;
  /** The saturation and brightness square. */
  area: string;
  saturation: string;
  brightness: string;
  hue: string;
  hex: string;
  swatches: string;
}

export interface ColorSwatch {
  value: string;
  /** Read out instead of the code: "Blue". */
  label: string;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/* the inset ring keeps a white color visible on a white surface */
const EDGE = "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:inset-ring after:inset-ring-foreground/10";
const CONTROL = "group/control relative touch-none outline-none select-none [--thumb:calc(var(--spacing)*4)]";
const THUMB =
  "pointer-events-none absolute size-(--thumb) -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.12),0_1px_3px_rgb(0_0_0/0.3)] ring-ring/50 group-focus-visible/control:ring-4 forced-colors:outline-2 forced-colors:outline-solid";

/* a point along the slider, inset by half a thumb at each end so the thumb stays on the track */
const travel = (fraction: number) => `calc(var(--thumb) / 2 + (100% - var(--thumb)) * ${fraction})`;

/** Arrows a step, Shift ten; Page keys ten; Home and End the ends. */
function keyDelta(event: KeyboardEvent, step: number): number | null {
  const size = event.shiftKey ? step * 10 : step;
  switch (event.key) {
    case "ArrowUp":
    case "ArrowRight":
      return size;
    case "ArrowDown":
    case "ArrowLeft":
      return -size;
    case "PageUp":
      return step * 10;
    case "PageDown":
      return -step * 10;
    case "Home":
      return -Infinity;
    case "End":
      return Infinity;
  }
  return null;
}

/** Pointer drags: captured, so a drag carries on outside the control. */
/** `thumbInset`: a slider's thumb stays on its track, so the travel is a thumb shorter than the track. */
function useDrag(update: (x: number, y: number) => void, thumbInset = false) {
  const pointer = useRef<number | null>(null);
  const move = (event: PointerEvent<HTMLElement>) => {
    const element = event.currentTarget;
    const inset = thumbInset ? ((element.lastElementChild as HTMLElement | null)?.offsetWidth ?? 0) : 0;
    const rect = element.getBoundingClientRect();
    const ratio = (offset: number, size: number) => (size > inset ? clamp((offset - inset / 2) / (size - inset), 0, 1) : 0);
    update(ratio(event.clientX - rect.left, rect.width), ratio(event.clientY - rect.top, rect.height));
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    if (pointer.current === event.pointerId) pointer.current = null;
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      pointer.current = event.pointerId;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      move(event);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (pointer.current === event.pointerId) move(event);
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
}

/**
 * A color field: a button with the color and its code that opens the picker. `fallback` is shown while
 * nothing is picked (the color that would be used anyway); picking from it starts there.
 */
export function ColorPicker({
  id,
  value,
  fallback,
  onChange,
  swatches,
  text,
  describedBy,
  className,
}: {
  id?: string;
  value: string;
  fallback: string;
  onChange: (hex: string) => void;
  swatches?: ColorSwatch[];
  text: ColorPickerText;
  describedBy?: string;
  className?: string;
}) {
  const shown = normalizeHex(value) ?? normalizeHex(fallback) ?? "#000000";
  // the channels behind the value, so the hue of a gray and the area's spot survive a drag through gray
  const [held, setHeld] = useState<{ hex: string; hsv: Hsv }>(() => ({ hex: shown, hsv: hexToHsv(shown) }));
  let hsv = held.hsv;
  if (held.hex !== shown) {
    hsv = hexToHsv(shown, held.hsv[0]);
    setHeld({ hex: shown, hsv });
  }
  const set = (next: Hsv) => {
    const channels: Hsv = [clamp(next[0], 0, 360), clamp(next[1], 0, 100), clamp(next[2], 0, 100)];
    const hex = hsvToHex(channels);
    setHeld({ hex, hsv: channels });
    if (hex !== normalizeHex(value)) onChange(hex);
  };

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-describedby={describedBy}
            className={cn("justify-start font-normal tabular-nums", className)}
          />
        }
      >
        <Swatch color={shown} />
        <span className={cn("flex-1 text-start", !normalizeHex(value) && "text-muted-foreground")}>{shown}</span>
        <ChevronDownIcon aria-hidden className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={text.dialog} className="w-72 max-w-[calc(100vw-1rem)] gap-3">
        <Area hsv={hsv} set={set} text={text} />
        <HueSlider hsv={hsv} set={set} text={text} />
        <HexField hex={shown} onHex={(hex) => set(hexToHsv(hex, hsv[0]))} text={text} />
        {swatches && swatches.length > 0 && <Swatches swatches={swatches} current={normalizeHex(value)} onPick={(hex) => set(hexToHsv(hex, hsv[0]))} text={text} />}
      </PopoverContent>
    </Popover>
  );
}

function Swatch({ color, className }: { color: string; className?: string }) {
  return <span aria-hidden className={cn("relative inline-flex size-4 shrink-0 rounded-[6px] forced-color-adjust-none", EDGE, className)} style={{ background: color }} />;
}

/** The saturation (across) and brightness (up) square at the current hue: one slider to a screen reader. */
function Area({ hsv, set, text }: { hsv: Hsv; set: (hsv: Hsv) => void; text: ColorPickerText }) {
  const [hue, saturation, brightness] = hsv;
  const drag = useDrag((x, y) => set([hue, x * 100, (1 - y) * 100]));
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={text.area}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(saturation)}
      aria-valuetext={`${text.saturation} ${Math.round(saturation)}%, ${text.brightness} ${Math.round(brightness)}%`}
      dir="ltr"
      className={cn(
        CONTROL,
        EDGE,
        "h-40 w-full rounded-lg bg-[linear-gradient(to_top,#000,transparent),linear-gradient(to_right,#fff,transparent)] forced-color-adjust-none",
      )}
      style={{ backgroundColor: `hsl(${hue} 100% 50%)` }}
      onKeyDown={(event) => {
        const delta = keyDelta(event, 1);
        if (delta === null) return;
        event.preventDefault();
        const vertical = event.key === "ArrowUp" || event.key === "ArrowDown" || event.key.startsWith("Page");
        if (vertical) set([hue, saturation, Math.round(brightness) + delta]);
        else set([hue, Math.round(saturation) + delta, brightness]);
      }}
      {...drag}
    >
      <div className={THUMB} style={{ left: `${saturation}%`, top: `${100 - brightness}%` }} />
    </div>
  );
}

const HUE_TRACK = `linear-gradient(to right, ${Array.from({ length: 13 }, (_, i) => `${hsvToHex([i * 30, 100, 100])} ${travel(i / 12)}`).join(", ")})`;

function HueSlider({ hsv, set, text }: { hsv: Hsv; set: (hsv: Hsv) => void; text: ColorPickerText }) {
  const [hue, saturation, brightness] = hsv;
  const drag = useDrag((x) => set([x * 360, saturation, brightness]), true);
  return (
    // a taller strip under a finger: the track is 12 px, the touch area 32 px
    <div className="flex items-center pointer-coarse:py-2.5">
      <div
        role="slider"
        tabIndex={0}
        aria-label={text.hue}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hue)}
        aria-valuetext={`${Math.round(hue)}°`}
        dir="ltr"
        className={cn(CONTROL, EDGE, "h-3 w-full rounded-full forced-color-adjust-none")}
        style={{ background: HUE_TRACK }}
        onKeyDown={(event) => {
          const delta = keyDelta(event, 1);
          if (delta === null) return;
          event.preventDefault();
          set([Math.round(hue) + delta, saturation, brightness]);
        }}
        {...drag}
      >
        <div className={THUMB} style={{ left: travel(hue / 360), top: "50%" }} />
      </div>
    </div>
  );
}

/** The code, typed: read on Enter and when the field is left; Escape puts the color's code back. */
function HexField({ hex, onHex, text }: { hex: string; onHex: (hex: string) => void; text: ColorPickerText }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const read = () => {
    if (draft === null) return;
    const typed = normalizeHex(draft);
    setDraft(null);
    if (typed && typed !== hex) onHex(typed);
  };
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {text.hex}
      </label>
      <Input
        id={id}
        value={draft ?? hex}
        maxLength={7}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        aria-invalid={draft !== null && !normalizeHex(draft) ? true : undefined}
        className="flex-1 font-mono tabular-nums"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={read}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            read();
          } else if (event.key === "Escape" && draft !== null) {
            // the popover stays open: only the typing is undone
            event.stopPropagation();
            setDraft(null);
          }
        }}
      />
    </div>
  );
}

/** Preset colors as a listbox: one tab stop, arrows move, Enter or Space picks. */
function Swatches({
  swatches,
  current,
  onPick,
  text,
}: {
  swatches: ColorSwatch[];
  current: string | null;
  onPick: (hex: string) => void;
  text: ColorPickerText;
}) {
  const base = useId();
  const selected = swatches.findIndex((s) => normalizeHex(s.value) === current);
  const [active, setActive] = useState<number | null>(null);
  const optionId = (index: number) => `${base}-${index}`;
  return (
    <div
      role="listbox"
      tabIndex={0}
      aria-label={text.swatches}
      aria-activedescendant={active === null ? undefined : optionId(active)}
      className="group/swatches grid grid-cols-[repeat(auto-fill,var(--sw))] justify-between [--sw:--spacing(8)] pointer-coarse:[--sw:--spacing(10)] gap-1.5 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      onFocus={(event) => {
        if (event.target === event.currentTarget && active === null) setActive(Math.max(0, selected));
      }}
      onBlur={() => setActive(null)}
      onKeyDown={(event) => {
        const index = active ?? Math.max(0, selected);
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onPick(swatches[index].value);
          return;
        }
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
        const step: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 };
        let next: number | null = null;
        if (event.key === "Home") next = 0;
        else if (event.key === "End") next = swatches.length - 1;
        else if (event.key in step) next = clamp(index + step[event.key], 0, swatches.length - 1);
        if (next === null) return;
        event.preventDefault();
        setActive(next);
      }}
    >
      {swatches.map((swatch, index) => {
        const hex = normalizeHex(swatch.value) ?? "#000000";
        const isSelected = index === selected;
        return (
          <div
            key={swatch.value}
            id={optionId(index)}
            role="option"
            aria-selected={isSelected}
            aria-label={swatch.label}
            title={swatch.label}
            data-active={active === index ? "" : undefined}
            className={cn(
              "relative flex size-(--sw) cursor-pointer items-center justify-center rounded-lg outline-offset-2 forced-color-adjust-none [&_svg]:size-4",
              "group-focus-visible/swatches:data-active:outline-2 group-focus-visible/swatches:data-active:outline-ring",
              EDGE,
            )}
            style={{ background: hex, color: inkOn(hex) }}
            onClick={() => {
              setActive(index);
              onPick(hex);
            }}
          >
            {isSelected && <CheckIcon aria-hidden />}
          </div>
        );
      })}
    </div>
  );
}

