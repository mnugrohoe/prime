import { z } from "zod";
import { transactionTypes } from "@/lib/domain";

// One schema for the category form and its action.

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  type: z.enum(transactionTypes),
  inReports: z.boolean(),
  inWealth: z.boolean(),
  /** Comma or newline separated in the form; stored one row per keyword. */
  keywords: z.array(z.string().trim().min(2).max(40)).max(50),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
