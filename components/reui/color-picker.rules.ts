// The color math of components/reui/color-picker.tsx, from ReUI's color picker (free, MIT), cut to the
// one format Prime stores: 6-digit hex, no alpha. HSV (hue, saturation, brightness) is what the area
// and the hue slider move; hue 0–360, the rest 0–100.

export type Hsv = [hue: number, saturation: number, brightness: number];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** "#0060af", "0060AF" or "#06a" to "#0060AF"; anything else null. */
export function normalizeHex(text: string): string | null {
  const match = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(text.trim());
  if (!match) return null;
  const digits = match[1].length === 3 ? [...match[1]].map((c) => c + c).join("") : match[1];
  return `#${digits.toUpperCase()}`;
}

/** A hex color to HSV. A gray has no hue of its own, so it keeps `fallbackHue` (the slider stays put). */
export function hexToHsv(hex: string, fallbackHue = 0): Hsv {
  const value = normalizeHex(hex) ?? "#000000";
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  let hue = fallbackHue;
  if (delta > 1e-9) {
    hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
    hue = (((hue * 60) % 360) + 360) % 360;
  }
  return [hue, max === 0 ? 0 : (delta / max) * 100, max * 100];
}

export function hsvToHex([hue, saturation, brightness]: Hsv): string {
  const s = clamp(saturation, 0, 100) / 100;
  const v = clamp(brightness, 0, 100) / 100;
  const h = (((hue % 360) + 360) % 360) / 60;
  const channel = (n: number) => {
    const k = (n + h) % 6;
    const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`.toUpperCase();
}

/** Black or white, whichever reads better on the color (the check mark on a swatch). */
export function inkOn(hex: string): "#000" | "#fff" {
  const value = normalizeHex(hex) ?? "#000000";
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(value.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.36 ? "#000" : "#fff";
}
