"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CheckIcon, ChevronDownIcon, MicIcon, PlusIcon, SparklesIcon, SquareIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { PRIME_MODEL, PRIME_MODEL_LABEL } from "@/features/assistant/client";
import { type ChatText } from "./chat-reply";
import { EXAMPLES, type Recognition } from "./chat-panel-parts";

/** The model pill sits next to the plus, as in Claude's app; nothing when no key is set. */
export function ModelSlot({ models, model, text, onChange }: { models: { id: string; label: string; featured?: boolean }[]; model: string; text: ChatText; onChange: (id: string) => void }) {
  return models.length > 0 ? <ModelPicker models={models} value={model} text={text} onChange={onChange} /> : null;
}

/** The plus of Claude's box: questions the bot reads today, dropped into the field to edit or send. */
export function QuickMenu({ text, onPick }: { text: ChatText; onPick: (example: string) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant="secondary" size="icon" aria-label={text.composer.add} className="size-12 shrink-0 rounded-full md:size-10" />}>
        <PlusIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top">
        <DropdownMenuGroup>
          <p className="px-2 py-1.5 text-xs text-muted-foreground">{text.composer.quick}</p>
          {EXAMPLES.map((example) => (
            <DropdownMenuItem key={example} onClick={() => onPick(example)}>
              {example}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Dictation with the browser's own speech recognition (nothing is sent to this app); hidden where the browser has none. */
export function VoiceButton({ text, lang, onText }: { text: ChatText; lang: string; onText: (spoken: string) => void }) {
  // the browser either has speech recognition or not; the server render assumes not
  const supported = useSyncExternalStore(
    () => () => undefined,
    () => "SpeechRecognition" in window || "webkitSpeechRecognition" in window,
    () => false,
  );
  const [listening, setListening] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  useEffect(() => () => recognition.current?.stop(), []);
  if (!supported) return null;
  const toggle = () => {
    if (listening) return recognition.current?.stop();
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition!;
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = false;
    r.onresult = (e) => onText(Array.from(e.results, (x) => x[0]?.transcript ?? "").join(" ").trim());
    r.onerror = () => toast.add({ title: text.composer.voiceFail, type: "error" });
    r.onend = () => setListening(false);
    recognition.current = r;
    setListening(true);
    r.start();
  };
  return (
    <Button type="button" variant="secondary" size="icon" onClick={toggle} aria-pressed={listening} aria-label={listening ? text.composer.voiceStop : text.composer.voice} className={cn("size-12 shrink-0 rounded-full md:size-10", listening && "bg-primary/15 text-primary")}>
      {listening ? <SquareIcon className="motion-safe:animate-pulse" /> : <MicIcon />}
    </Button>
  );
}

/** Which model reads what the dictionary cannot, like the picker in Claude's box. Prime is the default: an AI model only when it must. */
function ModelPicker({ models, value, text, onChange }: { models: { id: string; label: string; featured?: boolean }[]; value: string; text: ChatText; onChange: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const options = [{ id: PRIME_MODEL, label: PRIME_MODEL_LABEL }, ...models];
  const current = options.find((o) => o.id === value) ?? options[0]!;
  // what is picked stays on the menu even when it is not a featured model
  const shown = options.filter((o) => o.id === PRIME_MODEL || ("featured" in o && o.featured) || o.id === current.id);
  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant="secondary" size="sm" aria-label={text.model.label} className="h-12 max-w-52 min-w-0 shrink gap-2 rounded-full px-4 md:h-10" />}>
        <SparklesIcon data-icon="inline-start" />
        <span className="truncate">{current.label}</span>
        <ChevronDownIcon data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="max-h-72 overflow-y-auto">
        <DropdownMenuGroup>
          {shown.map((option) => (
            <DropdownMenuItem key={option.id} onClick={() => onChange(option.id)}>
              <span className="flex-1">{option.label}</span>
              {option.id === current.id && <CheckIcon aria-hidden />}
            </DropdownMenuItem>
          ))}
          {options.length > shown.length && <DropdownMenuItem onClick={() => setAll(true)}>{text.model.all}</DropdownMenuItem>}
        </DropdownMenuGroup>
        <p className="px-2 py-1.5 text-xs text-muted-foreground">{text.model.hint}</p>
      </DropdownMenuContent>
    </DropdownMenu>
    <Dialog open={all} onOpenChange={setAll}>
      <DialogContent closeLabel={text.model.close} className="max-h-[80dvh] overflow-y-auto sm:max-w-md">
        <DialogTitle>{text.model.allTitle}</DialogTitle>
        <p className="text-sm text-muted-foreground">{text.model.allHint}</p>
        <div className="flex flex-col gap-1">
          {options.map((option) => (
            <Button key={option.id} type="button" variant={option.id === current.id ? "secondary" : "ghost"} className="justify-start" onClick={() => { onChange(option.id); setAll(false); }}>
              <span className="flex-1 truncate text-left">{option.label}</span>
              {option.id === current.id && <CheckIcon data-icon="inline-end" />}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
