// The description as it is stored (owner 2026-12-16): typing stays casual, the data reads tidy. Spaces are
// collapsed, stray separators at either end go, and the first word gets its capital. A first word that
// already has a capital anywhere (iPhone, BCA) is left as written, and so is the rest of the line. Pure.

export function tidyDescription(text: string): string {
  const clean = text
    .replace(/[\p{Cc}\s]+/gu, " ")
    .replace(/^[\s,;:]+|[\s,;:-]+$/g, "")
    .trim();
  const first = clean.split(" ", 1)[0]!;
  if (first !== first.toLowerCase()) return clean;
  return clean.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase());
}
