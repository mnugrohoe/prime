"use client";

import { ChevronRightIcon, TerminalIcon } from "lucide-react";
import { cn } from "cn";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { BotMeta } from "./chat.store";
import type { ChatText } from "./chat-reply";

// One quiet line under a reply, "Tools 2 ›", that opens a bottom sheet with what the bot read and how sure it was
// (docs/23-REDESIGN.md stage 6; the owner's reference: the Claude app's "Ran 2 commands"). It replaces the model
// chip and the two dropdowns that every bubble carried. The sheet is held by the thread, one for all replies: a
// message component can be drawn again while the thread settles, and a sheet of its own would close with it.

export interface StepsData {
  meta: BotMeta | undefined;
  via: string | null;
}

function stepsLabel({ meta, via }: StepsData, text: ChatText): string | null {
  const tools = meta?.tools ?? [];
  if (tools.length === 0 && !via) return null;
  return tools.length > 0 ? text.via.tools.replace("{count}", String(tools.length)) : text.via.steps.title;
}

export function StepsButton({ data, text, onOpen }: { data: StepsData; text: ChatText; onOpen: (data: StepsData) => void }) {
  const label = stepsLabel(data, text);
  if (!label) return null;
  return (
    <button
      type="button"
      onClick={() => onOpen(data)}
      className="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 py-0.5 text-xs text-muted-foreground outline-none select-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <TerminalIcon className="size-3" aria-hidden />
      {label}
      <ChevronRightIcon className="size-3" aria-hidden />
    </button>
  );
}

export function StepsSheet({ data, text, onClose }: { data: StepsData | null; text: ChatText; onClose: () => void }) {
  if (!data) return null;
  const { meta, via } = data;
  const tools = meta?.tools ?? [];
  const steps = meta?.steps ?? [];
  const percent = meta?.confidence;
  const label = stepsLabel(data, text) ?? "";
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="max-h-[80dvh] gap-0 overflow-y-auto rounded-t-3xl pb-[env(safe-area-inset-bottom)]">
        <SheetHeader>
          <SheetTitle>{via ?? label}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-5 px-4 pb-6">
          {tools.length > 0 && (
            <section aria-label={text.via.toolsTitle} className="flex flex-col gap-2">
              <h3 className="text-xs font-medium text-muted-foreground">{text.via.toolsTitle}</h3>
              <ul className="flex flex-col gap-2 font-mono text-xs">
                {tools.map((call, i) => {
                  const args = Object.entries(call.input ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== "");
                  return (
                    <li key={`${call.tool}-${i}`} className="rounded-xl bg-muted px-3 py-2">
                      <span className="text-primary">{call.tool}</span>
                      <span className="text-muted-foreground">(</span>
                      {args.length === 0 ? (
                        <span className="text-muted-foreground">{text.via.noInput}</span>
                      ) : (
                        args.map(([k, v], j) => (
                          <span key={k}>
                            {j > 0 && <span className="text-muted-foreground">, </span>}
                            {k}: <span className="break-all">{typeof v === "string" ? `"${v}"` : JSON.stringify(v)}</span>
                          </span>
                        ))
                      )}
                      <span className="text-muted-foreground">)</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {via && (
            <section aria-label={text.via.steps.title} className="flex flex-col gap-2">
              <h3 className="text-xs font-medium text-muted-foreground">{text.via.steps.title}</h3>
              <ul className="flex flex-col gap-1.5 text-sm">
                {steps.map((step) => (
                  <li key={step.k} className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">{text.via.steps[step.k]}</span>
                    <span className={cn("tabular-nums", step.points < step.max && "text-amber-700 dark:text-amber-300")}>{step.max === 0 ? step.points : `${step.points}/${step.max}`}</span>
                  </li>
                ))}
                {percent !== undefined && (
                  <li className="mt-1 flex items-center justify-between gap-3 border-t pt-2 font-medium">
                    <span>{text.via.steps.total}</span>
                    <span className="tabular-nums">{percent}%</span>
                  </li>
                )}
              </ul>
              {meta?.shape && (
                <p className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                  <span>{text.via.steps.shapeLine}</span>
                  <span className="font-mono text-foreground">{meta.shape}</span>
                </p>
              )}
              {meta?.model && <p className="text-sm text-muted-foreground">{text.via.steps.model.replace("{model}", meta.model)}</p>}
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
