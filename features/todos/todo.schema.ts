import { z } from "zod";
import { persons } from "@/lib/domain";

export const todoInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  notes: z.string().trim().max(1000).nullish().transform((v) => v || null),
  assignee: z.enum(persons),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullish()
    .transform((v) => v || null),
});
export type TodoValues = z.input<typeof todoInputSchema>;
