"use client";

import { useSyncExternalStore } from "react";
import { WifiOffIcon } from "lucide-react";

// F10: a quiet line on top of every page while the device is offline. Saving needs the server, so it
// says what will not work rather than hiding it.

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function OfflineBanner({ text }: { text: string }) {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <p role="status" className="flex items-center justify-center gap-2 border-b bg-muted px-4 py-2 text-xs text-muted-foreground">
      <WifiOffIcon className="size-4" /> {text}
    </p>
  );
}
