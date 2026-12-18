// The theme the member picks on this device (owner 2026-12-18, docs/02-DESIGN.md UX-T1): an accent colour and a
// base for the background and text. Both are Tailwind colours; the CSS (app/globals.css) knows each by name.
// No accent is reddish or greenish: red and green are for destructive and growth, and an accent near them
// would be mistaken for them. Pure.

export const ACCENTS = ["teal", "cyan", "sky", "blue", "indigo", "violet", "purple", "amber"] as const;
export type Accent = (typeof ACCENTS)[number];
export const BASES = ["tinted", "slate", "gray", "zinc", "neutral", "stone"] as const;
export type Base = (typeof BASES)[number];

export const DEFAULT_ACCENT: Accent = "teal";
/** Surfaces and text tinted with the accent, as the app was before the theme. */
export const DEFAULT_BASE: Base = "tinted";

export const ACCENT_KEY = "prime-accent";
export const BASE_KEY = "prime-base";

/** The hue of each accent, for its swatch; the CSS holds the same numbers (app/globals.css). */
export const accentHue: Record<Accent, number> = { teal: 198.3, cyan: 215, sky: 237, blue: 262, indigo: 277, violet: 293, purple: 303, amber: 70 };
/** Hue and chroma of each base's swatch. */
export const baseSwatch: Record<Base, { hue: number; chroma: number }> = {
  tinted: { hue: 205, chroma: 0.02 },
  slate: { hue: 255, chroma: 0.035 },
  gray: { hue: 260, chroma: 0.02 },
  zinc: { hue: 286, chroma: 0.01 },
  neutral: { hue: 0, chroma: 0 },
  stone: { hue: 60, chroma: 0.012 },
};

export const asAccent = (value: unknown): Accent => ((ACCENTS as readonly unknown[]).includes(value) ? (value as Accent) : DEFAULT_ACCENT);
export const asBase = (value: unknown): Base => ((BASES as readonly unknown[]).includes(value) ? (value as Base) : DEFAULT_BASE);

/** Puts the choice on <html> now and keeps it on this device; the teal and tinted defaults leave no attribute. */
export function applyTheme(accent: Accent, base: Base): void {
  const root = document.documentElement;
  if (accent === DEFAULT_ACCENT) root.removeAttribute("data-accent");
  else root.setAttribute("data-accent", accent);
  if (base === DEFAULT_BASE) root.removeAttribute("data-base");
  else root.setAttribute("data-base", base);
  try {
    localStorage.setItem(ACCENT_KEY, accent);
    localStorage.setItem(BASE_KEY, base);
  } catch {
    // private mode: the choice lasts until the page closes
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export const THEME_EVENT = "prime-theme";

/** The saved choice, as the page would apply it; the default when nothing is saved or storage is shut. */
export function savedTheme(): { accent: Accent; base: Base } {
  try {
    return { accent: asAccent(localStorage.getItem(ACCENT_KEY)), base: asBase(localStorage.getItem(BASE_KEY)) };
  } catch {
    return { accent: DEFAULT_ACCENT, base: DEFAULT_BASE };
  }
}

/** The script that runs before the first paint, so a saved theme never flashes the default. */
export const themeScript = `try{var d=document.documentElement,s=localStorage,a=s.getItem('${ACCENT_KEY}'),b=s.getItem('${BASE_KEY}');if(a&&a!=='${DEFAULT_ACCENT}')d.setAttribute('data-accent',a);if(b&&b!=='${DEFAULT_BASE}')d.setAttribute('data-base',b)}catch(e){}`;
