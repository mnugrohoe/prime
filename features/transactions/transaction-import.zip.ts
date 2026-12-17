import { inflateRawSync } from "node:zlib";

// An uploaded xlsx is a zip that the member made, so its own word on sizes is not trusted (Cloudflare audit lot C4,
// 2026-12-17). `safeXlsx` unpacks it here, counting the bytes that really come out and stopping at a limit, keeps only the
// parts the import reads (the sheets, their shared text and styles), drops the workbook's named ranges, and packs those
// parts again without compression. ExcelJS then reads a file whose real size is known, with nothing in it that grows
// a few bytes into millions of cells. Null when the file cannot be read this way or would unpack past the limit.

/** The parts the import needs: the package's index, the workbook, its sheets, the shared text and the styles. */
const KEPT = [/^\[Content_Types\]\.xml$/, /^_rels\/\.rels$/, /^xl\/workbook\.xml$/, /^xl\/_rels\/workbook\.xml\.rels$/, /^xl\/worksheets\/sheet\d+\.xml$/, /^xl\/sharedStrings\.xml$/, /^xl\/styles\.xml$/, /^xl\/theme\/theme\d+\.xml$/];

/** A zip this small never has more parts than this. */
const MAX_ENTRIES = 1000;

/** Parts of a sheet ExcelJS would turn from a short range into one object per cell, row or column; the import reads none of them. */
export const IGNORED_SHEET_PARTS = ["mergeCells", "dataValidations", "conditionalFormatting", "hyperlinks", "extLst", "cols", "autoFilter", "drawing", "legacyDrawing", "picture", "tableParts", "rowBreaks"];

interface Entry {
  name: string;
  data: Uint8Array;
}

/** The parts of the zip, unpacked, or null. `limit` bounds the bytes that come out, all parts together. */
export function unpackZip(bytes: Uint8Array, limit: number): Entry[] | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  // the end-of-central-directory record is in the last 64 KB + 22 bytes
  for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 65_557); at--) {
    if (view.getUint32(at, true) === 0x06054b50) {
      end = at;
      break;
    }
  }
  if (end < 0) return null;
  const count = view.getUint16(end + 10, true);
  if (count > MAX_ENTRIES) return null;
  let at = view.getUint32(end + 16, true);
  let left = limit;
  const entries: Entry[] = [];
  const names = new Set<string>();
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) return null;
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const packed = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    if (at + 46 + nameLength > bytes.length) return null;
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    // encrypted, zip64, or a name given twice: not a file Excel writes
    if (flags & 1 || packed === 0xffffffff || local === 0xffffffff || names.has(name)) return null;
    names.add(name);
    if (!KEPT.some((part) => part.test(name))) continue;
    if (local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50) return null;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (start + packed > bytes.length) return null;
    const raw = bytes.subarray(start, start + packed);
    let data: Uint8Array;
    if (method === 0) data = raw;
    else if (method === 8) {
      try {
        // stops as soon as more than what is left would come out
        data = inflateRawSync(raw, { maxOutputLength: Math.max(1, left) });
      } catch {
        return null;
      }
    } else return null;
    if (data.length > left) return null;
    left -= data.length;
    entries.push({ name, data });
  }
  return entries;
}

/** The workbook part without its named ranges, which ExcelJS would spread over every cell they cover. */
export function withoutDefinedNames(workbookXml: string): string {
  return workbookXml.replace(/<(\w+:)?definedNames\b[^>]*\/>/g, "").replace(/<(\w+:)?definedNames\b[^>]*>[\s\S]*?<\/(\w+:)?definedNames>/g, "");
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Packs parts into a zip without compression. */
export function packZip(entries: Entry[]): Uint8Array {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const crc = crc32(entry.data);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, entry.data.length, true);
    lv.setUint32(22, entry.data.length, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, entry.data.length, true);
    cv.setUint32(24, entry.data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    central.set(name, 46);
    locals.push(local, entry.data);
    centrals.push(central);
    offset += local.length + entry.data.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const out = new Uint8Array(offset + centralSize + 22);
  let at = 0;
  for (const part of [...locals, ...centrals, end]) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** The xlsx again with only what the import reads, its real unpacked size at most `limit`; null when it cannot be. */
export function safeXlsx(bytes: Uint8Array, limit: number): Uint8Array | null {
  const entries = unpackZip(bytes, limit);
  if (!entries || !entries.some((e) => e.name === "xl/workbook.xml")) return null;
  return packZip(
    entries.map((entry) =>
      entry.name === "xl/workbook.xml" ? { name: entry.name, data: new TextEncoder().encode(withoutDefinedNames(new TextDecoder().decode(entry.data))) } : entry,
    ),
  );
}
