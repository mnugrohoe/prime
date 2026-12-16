import { z } from "zod";

// One schema for the vendor form and its action.

const text = (max: number) => z.string().trim().max(max).default("");

export const vendorInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  type: text(40),
  phone: text(30),
  address: text(200),
  notes: text(200),
});

export type VendorInput = z.input<typeof vendorInputSchema>;
