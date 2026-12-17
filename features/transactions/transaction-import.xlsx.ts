import "server-only";
import ExcelJS from "exceljs";
import type { Messages } from "@/lib/i18n/messages";
import type { Person } from "@/lib/domain";
import { persons } from "@/lib/domain";
import { IMPORT_MAX_ROWS, IMPORT_MAX_UNPACKED, importColumns, type CellValue, type RawImportRow } from "./transaction-import.rules";
import { IGNORED_SHEET_PARTS, safeXlsx } from "./transaction-import.zip";

// The xlsx side of the import (owner, 2026-12-07): writes the template with a guide and dropdowns,
// and reads a filled one back into cells. The checks are in transaction-import.rules.ts.

type TemplateText = Messages["transactions"]["import"]["template"];

export interface TemplateLists {
  people: Record<Person, string>;
  accounts: string[];
  categories: { name: string; type: string }[];
}

/** Rows the dropdowns and formats cover, under the header. */
const ROWS = IMPORT_MAX_ROWS;

/** A sheet name inside a formula: quoted, with its quotes doubled. */
const ref = (sheet: string, range: string) => `'${sheet.replace(/'/g, "''")}'!${range}`;

/** exceljs keeps range validations in `worksheet.dataValidations`, which its type file leaves out. */
const validations = (sheet: ExcelJS.Worksheet) =>
  (sheet as unknown as { dataValidations: { add(range: string, rule: ExcelJS.DataValidation): void } }).dataValidations;

export async function buildTemplate(text: TemplateText, lists: TemplateLists): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  book.creator = "Prime";
  const data = book.addWorksheet(text.sheet, { views: [{ state: "frozen", ySplit: 1 }] });
  const guide = book.addWorksheet(text.guideSheet);
  const choices = book.addWorksheet(text.listsSheet);

  const h = text.headers;
  data.columns = [
    { header: h.date, width: 14, style: { numFmt: "yyyy-mm-dd" } },
    { header: h.person, width: 14 },
    { header: h.account, width: 24 },
    { header: h.category, width: 30 },
    { header: h.toAccount, width: 24 },
    { header: h.amount, width: 16, style: { numFmt: "#,##0.##" } },
    { header: h.description, width: 44 },
  ];
  data.getRow(1).font = { bold: true };
  data.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFEFEF" } };

  // the lists the dropdowns read
  choices.columns = [
    { header: h.person, width: 14 },
    { header: h.account, width: 24 },
    { header: h.category, width: 30 },
    { header: text.type, width: 18 },
  ];
  choices.getRow(1).font = { bold: true };
  persons.forEach((p, i) => (choices.getCell(i + 2, 1).value = lists.people[p]));
  lists.accounts.forEach((name, i) => (choices.getCell(i + 2, 2).value = name));
  lists.categories.forEach((c, i) => {
    choices.getCell(i + 2, 3).value = c.name;
    choices.getCell(i + 2, 4).value = c.type;
  });

  const list = (column: string, size: number, source: string, title: string) => {
    if (size === 0) return;
    validations(data).add(`${column}2:${column}${ROWS + 1}`, {
      type: "list",
      allowBlank: true,
      formulae: [ref(text.listsSheet, `$${source}$2:$${source}$${size + 1}`)],
      showErrorMessage: true,
      errorTitle: title,
      error: text.pickFromList,
    });
  };
  list("B", persons.length, "A", h.person);
  list("C", lists.accounts.length, "B", h.account);
  list("D", lists.categories.length, "C", h.category);
  list("E", lists.accounts.length, "B", h.toAccount);
  validations(data).add(`A2:A${ROWS + 1}`, {
    type: "date",
    operator: "greaterThan",
    allowBlank: true,
    formulae: [new Date(Date.UTC(2000, 0, 1))],
    showErrorMessage: true,
    error: text.dateHint,
  });
  validations(data).add(`F2:F${ROWS + 1}`, {
    type: "decimal",
    operator: "greaterThan",
    allowBlank: true,
    formulae: [0],
    showErrorMessage: true,
    error: text.amountHint,
  });

  guide.columns = [{ width: 110 }];
  guide.addRow([text.guideTitle]).font = { bold: true, size: 14 };
  guide.addRow([]);
  for (const line of [text.g1, text.g2, text.g3, text.g4, text.g5, text.g6, text.g7, text.g8, text.g9, text.g10]) {
    guide.addRow([line]).alignment = { wrapText: true, vertical: "top" };
  }

  return Buffer.from(await book.xlsx.writeBuffer());
}

/** A cell as a plain value: a formula gives its last result, rich text its text. */
function plain(value: ExcelJS.CellValue): CellValue {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" || typeof value === "string" || typeof value === "boolean") return value;
  if (value instanceof Date) return value;
  if (typeof value === "object") {
    if ("result" in value) return plain(value.result as ExcelJS.CellValue);
    if ("richText" in value) return value.richText.map((part) => part.text).join("");
    if ("text" in value && typeof value.text === "string") return value.text;
  }
  return null;
}

export class ImportFileError extends Error {
  readonly reason: "unreadable" | "tooMany";
  constructor(reason: "unreadable" | "tooMany") {
    super(reason);
    this.reason = reason;
    this.name = "ImportFileError";
  }
}

/**
 * What a sheet of a file may hold before it is refused while it is read, not after: the template's 500 rows with room for
 * a guide and lists, and a few columns more than the import's. Each cell is an object in memory (Cloudflare audit lot C4).
 */
const READ_LIMITS = { maxRows: 2_000, maxCols: 50 };

/** The filled rows of the first sheet, under its header row. Empty rows are skipped. */
export async function readImportFile(bytes: Uint8Array): Promise<RawImportRow[]> {
  // unpacked here with a real limit, and only the parts read below (transaction-import.zip.ts)
  const safe = safeXlsx(bytes, IMPORT_MAX_UNPACKED);
  if (!safe) throw new ImportFileError("unreadable");
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(safe as unknown as ExcelJS.Buffer, { ignoreNodes: IGNORED_SHEET_PARTS, ...READ_LIMITS } as Partial<ExcelJS.XlsxReadOptions>);
  } catch {
    throw new ImportFileError("unreadable");
  }
  const sheet = book.worksheets[0];
  if (!sheet) throw new ImportFileError("unreadable");
  const rows: RawImportRow[] = [];
  sheet.eachRow({ includeEmpty: false }, (row, line) => {
    if (line === 1) return;
    const cells = Object.fromEntries(
      importColumns.map((column, i) => {
        const value = plain(row.getCell(i + 1).value);
        return [column, typeof value === "string" && value.trim() === "" ? null : value];
      }),
    ) as RawImportRow["cells"];
    if (Object.values(cells).every((v) => v === null)) return;
    rows.push({ line, cells });
  });
  if (rows.length > IMPORT_MAX_ROWS) throw new ImportFileError("tooMany");
  return rows;
}
