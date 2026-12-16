import { z } from "zod";
import { parseDay } from "@/lib/dates";
import { persons } from "@/lib/domain";
import { appIdSchema } from "@/lib/id";
import { assetProblems, assetStatuses, assetTypes, tidyAsset } from "./asset.rules";

// One schema for the asset form and its action.

const optionalDay = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : typeof value === "string" ? parseDay(value) : value),
  z.date({ message: "date" }).nullable(),
);
const money = z.number().nonnegative().lt(1_000_000_000_000).nullable();
const text = (max: number) => z.string().trim().max(max).default("");
const optional = <T extends z.ZodType>(schema: T) => z.preprocess((value) => (value === "" ? null : value), schema.nullable().default(null));

export const assetInputSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    type: z.enum(assetTypes),
    status: z.enum(assetStatuses),
    owner: optional(z.enum(persons)),
    purchaseDate: optionalDay,
    purchasePriceIdr: money,
    transactionAppId: optional(appIdSchema),
    currentValueIdr: money,
    location: text(60),
    serialNumber: text(60),
    warrantyEnd: optionalDay,
    plateNumber: text(15),
    soldDate: optionalDay,
    soldPriceIdr: money,
    remarks: text(200),
    // a new vehicle's reminder dates (10: 3.4 #9); not stored on the asset
    taxDue: optionalDay,
    plateDue: optionalDay,
    insuranceDue: optionalDay,
  })
  .transform(tidyAsset)
  .superRefine((asset, ctx) => {
    for (const [path, message] of Object.entries(assetProblems(asset))) ctx.addIssue({ code: "custom", path: [path], message });
  });

export type AssetInput = z.input<typeof assetInputSchema>;
