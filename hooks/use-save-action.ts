"use client";

import { useState, useTransition } from "react";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";

/** A form's save: runs the server action, keeps the result for the field errors, and on success says so and closes. */
export function useSaveAction(onDone: () => void, savedText: string) {
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  function run(action: () => Promise<ActionResult<unknown>>, message = savedText) {
    startTransition(async () => {
      const saved = await action();
      setResult(saved);
      if (saved.ok) {
        toast.add({ title: message, type: "success" });
        onDone();
      }
    });
  }
  return { result, pending, run };
}
