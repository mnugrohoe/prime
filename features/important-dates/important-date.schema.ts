import { z } from "zod";
import { parseDay } from "@/lib/dates";
import { dateKinds, repeats } from "./important-date.rules";

// One schema for the important date form and its action.

export const importantDateInputSchema = z.object({
  title: z.string().trim().min(1).max(80),
  kind: z.enum(dateKinds),
  date: z.preprocess((value) => (typeof value === "string" ? parseDay(value) : value), z.date({ message: "date" })),
  repeat: z.enum(repeats),
  everyYears: z.number().int().min(1).max(50),
  // bounded like the fields beside them (Cloudflare audit F-8624138721)
  remindSchedule: z
    .string()
    .trim()
    .max(100)
    .regex(/^$|^every:\d{1,3}x\d{1,2}$|^\d{1,3}(\s*,\s*\d{1,3})*$/, "schedule"),
  userIds: z.array(z.string().min(1).max(64)).min(1, "nobody").max(50),
  notes: z.string().trim().max(200).default(""),
  active: z.boolean(),
});

export type ImportantDateInput = z.input<typeof importantDateInputSchema>;
