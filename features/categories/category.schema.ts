import { z } from "zod";
import { transactionTypes } from "@/lib/domain";
import { ICON_NAME } from "./category.icons";

// One schema for the category form and its action.

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  type: z.enum(transactionTypes),
  inReports: z.boolean(),
  inWealth: z.boolean(),
  /** The group it sits under; null or left out for a top-level category. */
  parentAppId: z.string().min(1).nullable().default(null),
  /** What the category is for (docs/19-CATEGORIES.md §5). */
  remarks: z.string().trim().max(300).default(""),
  /** A lucide icon name ("shopping-cart"); null or left out shows the default for the name. */
  icon: z.string().max(60).regex(ICON_NAME).nullable().default(null),
  /** Comma or newline separated in the form; stored one row per keyword. */
  keywords: z.array(z.string().trim().min(2).max(40)).max(100),
});

/** What a caller sends: the parent and the note may be left out. */
export type CategoryInput = z.input<typeof categoryInputSchema>;
