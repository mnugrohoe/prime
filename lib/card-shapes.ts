/**
 * The light shape under the logo, one per shape set (owner request 2026-12-06): soft like the card's
 * other shapes, a gently bulging left edge, then a flowing bottom that runs out to the card's right edge,
 * in a 104 × 80 box whose top and right run off the card. Each keeps the logo's place (x 8..88,
 * y 16..56) fully inside, stays 5 px or more from the balance (x ≥ 1) and ends above the middle row
 * where a progress percentage sits (y ≤ 80); card-shapes.test.ts checks all three.
 */
export const logoShapes = [
  "M8 0C-2 18 0 44 8 62C20 74 44 68 62 70C80 72 94 78 104 78V0Z",
  "M8 0C-2 22 0 50 10 62C24 72 52 68 70 66C86 64 96 68 104 70V0Z",
  "M10 0C0 20 0 46 8 62C26 80 70 60 104 66V0Z",
];
