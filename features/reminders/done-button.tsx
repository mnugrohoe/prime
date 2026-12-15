"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { markDone, markRead } from "./reminder.actions";

// "Done" on a reminder (R2.7): for the whole household, so the item leaves every member's list.

export function DoneButton({ reminderId, name, label, failed }: { reminderId: string; name: string; label: string; failed: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await markDone(reminderId).catch(() => null);
          if (!result?.ok) {
            toast.add({ title: failed, type: "error" });
            return;
          }
          void markRead(reminderId);
          router.refresh();
        })
      }
    >
      {label}
      <span className="sr-only"> {name}</span>
    </Button>
  );
}
