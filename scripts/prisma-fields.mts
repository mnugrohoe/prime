// `pnpm db:generate`: after `prisma generate`, writes lib/prisma-fields.ts from prisma/schema.prisma: for
// every model, the columns whose values Prisma hands back as objects (Date, Decimal, BigInt) and whether
// a date column is a calendar day (`@db.Date`). lib/prisma-rows.ts uses it to give rows the plain shape
// the code read from supabase-js (days as yyyy-MM-dd, times as ISO text, numbers as numbers).
// lib/prisma-fields.test.ts fails when the file is older than the schema.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { prismaFields, prismaNullable, renderPrismaFields } from "../lib/prisma-fields.rules.ts";

const root = join(import.meta.dirname, "..");
const schema = readFileSync(join(root, "prisma", "schema.prisma"), "utf8");
writeFileSync(join(root, "lib", "prisma-fields.ts"), renderPrismaFields(prismaFields(schema), prismaNullable(schema)));
console.log("lib/prisma-fields.ts written.");
