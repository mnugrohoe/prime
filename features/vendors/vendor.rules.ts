// What a vendor's phone number becomes on a phone: a link that starts the call (docs/23-REDESIGN.md stage 5). Pure.

/** `tel:` link for a number typed the way people write it ("+62 812-3456 7890", "(021) 555 1234"); null when it holds no digits. */
export function telHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const plus = phone.trim().startsWith("+") ? "+" : "";
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 3 ? `tel:${plus}${digits}` : null;
}
