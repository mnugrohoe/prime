// Spreadsheet links and ids. Pure, used by the Settings form (client) and lib/sheets-config.ts.

/** Spreadsheet id from a pasted link (`.../spreadsheets/d/<id>/edit`) or the id itself. */
export function spreadsheetIdFrom(input: string): string {
  const value = input.trim();
  return value.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/)?.[1] ?? value;
}

/** True when the text is, or contains, something shaped like a spreadsheet id. */
export function looksLikeSpreadsheet(input: string): boolean {
  return /^[A-Za-z0-9_-]{20,100}$/.test(spreadsheetIdFrom(input));
}

/** The link that opens the spreadsheet in Google Sheets. */
export function spreadsheetUrl(input: string): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetIdFrom(input)}/edit`;
}
