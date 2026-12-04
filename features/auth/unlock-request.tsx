"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/i18n/messages";
import { requestUnlock, type UnlockState } from "./auth.actions";

// Shown under the login form once an account is locked (docs/02-DESIGN.md §3.2). A separate form,
// because forms cannot nest.
export function UnlockRequest({ username, messages }: { username: string; messages: Messages["auth"]["unlock"] }) {
  const [state, action, pending] = useActionState<UnlockState, FormData>(requestUnlock, null);

  if (state === "SENT") {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {messages.sent}
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="username" value={username} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? messages.sending : messages.request}
      </Button>
      {state === "STORAGE" && (
        <p role="alert" className="text-sm text-destructive">
          {messages.failed}
        </p>
      )}
    </form>
  );
}
