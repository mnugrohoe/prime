// Pure: the special columns of each model in prisma/schema.prisma (scripts/prisma-fields.mts).

/** `day`: a calendar date (`@db.Date`); `time`: a timestamp; `decimal`, `bigint`: numbers Prisma wraps. */
export type FieldKind = "day" | "time" | "decimal" | "bigint" | "json";

export type FieldMap = Record<string, Record<string, FieldKind>>;

/** Each model's body lines (Windows or Unix line ends). */
function models(schema: string): [string, string[]][] {
  const text = schema.replace(/\r\n/g, "\n");
  return [...text.matchAll(/^model (\w+) \{\n([\s\S]*?)^\}/gm)].map((m) => [m[1]!, m[2]!.split("\n")]);
}

/** The columns that can hold null, per model: only they take `nulls: "last"` in an order. */
export function prismaNullable(schema: string): Record<string, string[]> {
  return Object.fromEntries(
    models(schema).map(([model, lines]) => [
      model,
      lines.map((line) => /^\s+(\w+)\s+[A-Z]\w*\?(\s|$)/.exec(line)?.[1]).filter((name): name is string => Boolean(name)),
    ]),
  );
}

export function prismaFields(schema: string): FieldMap {
  const out: FieldMap = {};
  for (const [model, lines] of models(schema)) {
    const fields: Record<string, FieldKind> = {};
    for (const line of lines) {
      const field = /^\s+(\w+)\s+(\w+)(\[\])?\??(.*)$/.exec(line);
      if (!field || field[3]) continue;
      const [, name, type, , rest] = field;
      if (type === "DateTime") fields[name!] = /@db\.Date\b/.test(rest!) ? "day" : "time";
      else if (type === "Decimal") fields[name!] = "decimal";
      else if (type === "BigInt") fields[name!] = "bigint";
      else if (type === "Json") fields[name!] = "json";
    }
    out[model] = fields;
  }
  return out;
}

const literal = (value: unknown) => JSON.stringify(value).replace(/"(\w+)":/g, "$1: ").replace(/,/g, ", ");

export function renderPrismaFields(map: FieldMap, nullable: Record<string, string[]>): string {
  const rows = (entries: [string, unknown][]) => entries.map(([model, value]) => `  ${model}: ${literal(value)},`).join("\n");
  return [
    "// Written by `pnpm db:generate` (scripts/prisma-fields.mts) from prisma/schema.prisma: do not edit.",
    'import type { FieldMap } from "./prisma-fields.rules";',
    "",
    `export const prismaFieldMap = {\n${rows(Object.entries(map))}\n} satisfies FieldMap;`,
    "",
    `export const prismaNullableMap: Record<string, string[]> = {\n${rows(Object.entries(nullable))}\n};`,
    "",
    "export type PrismaTable = keyof typeof prismaFieldMap;",
    "",
  ].join("\n");
}
