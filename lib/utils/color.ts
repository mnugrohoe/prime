// Avatar gradient made from a name (DESIGN.md §3 "People"): the same name always gets the same colors.
// Three oklch stops at a fixed lightness (0.52 to 0.44), so white initials reach at least 5:1 on every
// stop for every hue; checked across all 360 hues on 2026-12-04.

const STOPS = [
  { lightness: 0.52, hueShift: -25 },
  { lightness: 0.48, hueShift: 0 },
  { lightness: 0.44, hueShift: 25 },
];
const CHROMA = 0.11;

export function getColorByString(str: string) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  const stops = STOPS.map(
    ({ lightness, hueShift }) => `oklch(${lightness} ${CHROMA} ${(hue + hueShift + 360) % 360})`,
  );

  return {
    style: {
      background: `linear-gradient(135deg, ${stops.join(", ")})`,
      color: "#ffffff",
    },
  };
}
