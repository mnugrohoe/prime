import { deflateRawSync } from "node:zlib";
import ExcelJS from "exceljs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { packZip, safeXlsx, unpackZip, withoutDefinedNames } from "./transaction-import.zip";
import { ImportFileError, readImportFile } from "./transaction-import.xlsx";

const text = (s: string) => new TextEncoder().encode(s);
const decode = (b: Uint8Array) => new TextDecoder().decode(b);

/** A zip with one deflated part whose central directory declares `declared` bytes, whatever it really holds. */
function lyingZip(name: string, content: Uint8Array, declared: number): Uint8Array {
  const zip = packZip([{ name, data: deflateRawSync(content) }]);
  const view = new DataView(zip.buffer);
  // method 8 in the local and the central header, and the declared size in both
  view.setUint16(8, 8, true);
  view.setUint32(22, declared, true);
  const central = zip.length - 22 - (46 + name.length);
  view.setUint16(central + 10, 8, true);
  view.setUint32(central + 24, declared, true);
  return zip;
}

async function workbook(rows: (string | number)[][]): Promise<Uint8Array> {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Transactions");
  sheet.addRow(["Date", "Person", "Account", "Category", "To account", "Amount", "Description"]);
  for (const row of rows) sheet.addRow(row);
  book.definedNames.add("Transactions!$A$1:$A$3", "Picked");
  return new Uint8Array(await book.xlsx.writeBuffer());
}

/** The same file with `edit` applied to one of its parts. */
function editPart(bytes: Uint8Array, name: string, edit: (xml: string) => string): Uint8Array {
  const parts = unpackZip(bytes, 50_000_000)!;
  return packZip(parts.map((p) => (p.name === name ? { name, data: text(edit(decode(p.data))) } : p)));
}

describe("unpackZip and packZip", () => {
  it("give back the parts they were given", () => {
    const parts = [
      { name: "xl/workbook.xml", data: text("<workbook/>") },
      { name: "xl/worksheets/sheet1.xml", data: text("<worksheet/>") },
    ];
    expect(unpackZip(packZip(parts), 1000)?.map((p) => [p.name, decode(p.data)])).toEqual([
      ["xl/workbook.xml", "<workbook/>"],
      ["xl/worksheets/sheet1.xml", "<worksheet/>"],
    ]);
  });

  it("counts the bytes that really come out, not the sizes the file declares", () => {
    const bomb = lyingZip("xl/worksheets/sheet1.xml", new Uint8Array(30_000_000), 100);
    expect(bomb.length).toBeLessThan(100_000);
    expect(unpackZip(bomb, 20_000_000)).toBeNull();
    expect(unpackZip(bomb, 40_000_000)?.[0]?.data.length).toBe(30_000_000);
  });

  it("leaves out parts the import does not read", () => {
    const zip = packZip([
      { name: "xl/workbook.xml", data: text("<workbook/>") },
      { name: "xl/drawings/drawing1.xml", data: text("<x/>") },
    ]);
    expect(unpackZip(zip, 1000)?.map((p) => p.name)).toEqual(["xl/workbook.xml"]);
  });

  it("refuses a part named twice and a file that is not a zip", () => {
    const one = { name: "xl/workbook.xml", data: text("<workbook/>") };
    expect(unpackZip(packZip([one, one]), 1000)).toBeNull();
    expect(unpackZip(text("not a zip at all, just words"), 1000)).toBeNull();
  });
});

describe("withoutDefinedNames", () => {
  it("drops the named ranges and keeps the rest", () => {
    const xml = '<workbook><sheets><sheet name="A"/></sheets><definedNames><definedName name="x">A!$A$1:$XFD$1048576</definedName></definedNames><calcPr/></workbook>';
    expect(withoutDefinedNames(xml)).toBe('<workbook><sheets><sheet name="A"/></sheets><calcPr/></workbook>');
  });
});

describe("safeXlsx", () => {
  it("is null for a file without a workbook", () => {
    expect(safeXlsx(packZip([{ name: "xl/styles.xml", data: text("<styleSheet/>") }]), 1000)).toBeNull();
  });
});

describe("readImportFile", () => {
  it("reads the rows of a file Excel or the template wrote", async () => {
    const rows = await readImportFile(await workbook([["2026-12-01", "Eko", "BCA", "Food", "", 25000, "Lunch"]]));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.cells.amount).toBe(25000);
    expect(rows[0]?.cells.description).toBe("Lunch");
  });

  it("reads a file whose merge range covers the whole sheet without growing it", async () => {
    const file = editPart(await workbook([["2026-12-01", "Eko", "BCA", "Food", "", 1, "x"]]), "xl/worksheets/sheet1.xml", (xml) =>
      xml.replace("</sheetData>", '</sheetData><mergeCells count="1"><mergeCell ref="A1:XFD1048576"/></mergeCells>'),
    );
    const started = Date.now();
    expect(await readImportFile(file)).toHaveLength(1);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  it("refuses a file that unpacks past the limit", async () => {
    await expect(readImportFile(lyingZip("xl/workbook.xml", new Uint8Array(25_000_000), 10))).rejects.toThrow(ImportFileError);
  });

  it("refuses a sheet with thousands of rows while reading it", async () => {
    const many = Array.from({ length: 2_100 }, (_, i) => ["2026-12-01", "Eko", "BCA", "Food", "", i + 1, "x"]);
    await expect(readImportFile(await workbook(many))).rejects.toThrow(ImportFileError);
  });
});
