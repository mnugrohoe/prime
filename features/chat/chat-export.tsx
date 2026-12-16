"use client";

import { useState } from "react";
import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useDevice } from "@/components/device";
import { exportFileName, exportStep } from "./chat.export.rules";

// The chat as a file (GET /api/chat/export). Fetched here rather than through a plain download link, so a failed
// answer (a session that ended, an error) shows a toast instead of saving an empty file, and a phone gets the
// share sheet: an app installed on an iPhone cannot save a download.

const URL_PATH = "/api/chat/export";

/** With `member`, a Developer's masked copy of that member's chat; with `label`, a button with words. */
export function ChatExport({ text, member, label }: { text: { export: string; exportFailed: string }; member?: string; label?: string }) {
  const device = useDevice();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const response = await fetch(member ? `${URL_PATH}?member=${encodeURIComponent(member)}` : URL_PATH, { credentials: "same-origin", cache: "no-store" });
      const blob = response.ok ? await response.blob() : new Blob();
      const name = exportFileName(response.headers.get("Content-Disposition"), "prime-chat.md");
      const file = new File([blob], name, { type: blob.type || "text/markdown" });
      const canShare = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
      const step = exportStep({ ok: response.ok, size: blob.size }, device === "phone", canShare);
      if (step === "error") {
        toast.add({ title: text.exportFailed, type: "error" });
      } else if (step === "share") {
        await navigator.share({ files: [file], title: name }).catch((error: unknown) => {
          // closing the share sheet is not a failure
          if (!(error instanceof DOMException && error.name === "AbortError")) throw error;
        });
      } else {
        const href = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = href;
        link.download = name;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(href), 10_000);
      }
    } catch {
      toast.add({ title: text.exportFailed, type: "error" });
    } finally {
      setBusy(false);
    }
  };

  if (label) {
    return (
      <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={run} disabled={busy} aria-busy={busy}>
        {label}
      </Button>
    );
  }
  return (
    <Button type="button" variant="ghost" size="icon" onClick={run} disabled={busy} aria-busy={busy} aria-label={text.export}>
      <DownloadIcon aria-hidden />
    </Button>
  );
}
