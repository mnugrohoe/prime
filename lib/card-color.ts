// Tunes a card color for each theme (owner request 2026-12-05): a chosen or brand color is never used
// raw. In OKLCH, its hue is kept, its chroma capped so it never glows, and its lightness moved so the
// card text reaches 4.5:1 in both themes, also where the darker and lighter shapes sit. Pure: used by
// the server render, the account form preview and the design system page.

export interface TunedCard {
  /** Card background, `#rrggbb`. */
  bg: string;
  /** Text on it: white, or deep teal on a light card. */
  ink: string;
  /** The light shape under the logo: the card's hue, nearly white, so a logo drawn for a light page reads. */
  logoBg: string;
  /** Text on that shape (the short name when no logo loads): the card's hue, dark, 4.6:1 or more. */
  logoInk: string;
}

const WHITE = "#ffffff";
const INK = "#062c30";

type Rgb = [number, number, number];

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const toHex = (rgb: Rgb) =>
  "#" + rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0")).join("");

function rgbToOklch([r, g, b]: Rgb): [number, number, number] {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(a, bb), Math.atan2(bb, a)];
}

/** OKLCH to sRGB, or null when the color is outside sRGB. */
function oklchToRgb(L: number, C: number, h: number): Rgb | null {
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  if (lin.some((c) => c < -0.0005 || c > 1.0005)) return null;
  return lin.map((c) => toGamma(Math.min(1, Math.max(0, c)))) as Rgb;
}

/** The nearest in-gamut color: chroma is lowered until it fits. */
function fit(L: number, C: number, h: number): Rgb {
  for (let c = C; c >= 0; c -= 0.005) {
    const rgb = oklchToRgb(L, c, h);
    if (rgb) return rgb;
  }
  return oklchToRgb(L, 0, h)!;
}

const luminance = ([r, g, b]: Rgb) => 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(parseHex(a)!), luminance(parseHex(b)!)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

const mix = (c: Rgb, over: Rgb, amount: number): Rgb => c.map((v, i) => v * (1 - amount) + over[i]! * amount) as Rgb;

/** The weakest contrast of `ink` on the card: plain, under the dark shapes (14 %) and the light ones (10 %). */
function worst(bg: Rgb, ink: string): number {
  return Math.min(
    ...[bg, mix(bg, [0, 0, 0], 0.14), mix(bg, [1, 1, 1], 0.1)].map((c) => contrast(toHex(c), ink)),
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The card's colors in one theme. */
function tune(source: string, theme: "light" | "dark"): TunedCard {
  const rgb = parseHex(source) ?? parseHex("#475569")!;
  const [L0, C0, h] = rgbToOklch(rgb);
  // a very light pick (yellow, mint) stays light and takes dark text; everything else takes white
  const lightCard = L0 >= 0.74;
  let C = theme === "light" ? Math.min(C0, 0.17) : Math.min(C0 * 0.85, 0.13);
  let L = lightCard
    ? theme === "light"
      ? clamp(L0, 0.8, 0.9)
      : clamp(L0 - 0.08, 0.72, 0.8)
    : theme === "light"
      ? clamp(L0, 0.36, 0.56)
      : clamp(L0 * 0.9, 0.3, 0.46);
  const ink = lightCard ? INK : WHITE;
  const logo = logoColors(C0, h, theme);
  // step lightness away from the text until the weakest spot passes 4.5:1
  for (let i = 0; i < 40; i++) {
    const bg = fit(L, C, h);
    // 4.6, not 4.5: rounding to #rrggbb can cost a few hundredths
    if (worst(bg, ink) >= 4.6) return { bg: toHex(bg), ink, ...logo };
    L += lightCard ? 0.01 : -0.01;
    if (L <= 0.2 || L >= 0.97) C *= 0.8;
  }
  return { bg: toHex(fit(L, C, h)), ink, ...logo };
}

/**
 * The logo shape (owner request 2026-12-06): the card's hue at lightness 0.95 (0.88 in dark mode, so it
 * does not glare) with only a trace of chroma, and a dark text color of the same hue for it.
 */
function logoColors(C0: number, h: number, theme: "light" | "dark"): Pick<TunedCard, "logoBg" | "logoInk"> {
  const logoBg = toHex(fit(theme === "light" ? 0.95 : 0.88, Math.min(C0, theme === "light" ? 0.035 : 0.03), h));
  let L = 0.4;
  let logoInk = toHex(fit(L, Math.min(C0, 0.12), h));
  while (contrast(logoInk, logoBg) < 4.6 && L > 0.1) {
    L -= 0.02;
    logoInk = toHex(fit(L, Math.min(C0, 0.12), h));
  }
  return { logoBg, logoInk };
}

/** Both themes' colors for a card, from a brand color or the owner's pick. */
export function tuneCardColor(source: string): { light: TunedCard; dark: TunedCard } {
  return { light: tune(source, "light"), dark: tune(source, "dark") };
}

export const isHexColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);
