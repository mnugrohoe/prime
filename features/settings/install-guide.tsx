"use client";

import { useEffect, useState } from "react";
import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import type { Messages } from "@/lib/i18n/messages";

// "Add to Home Screen" (F11, docs/02-DESIGN.md §3.3): shown once on a phone after sign-in, and again
// from Settings → Profile. Android gets the browser's own install prompt; iPhone gets the steps.

type InstallText = Messages["settings"]["install"];

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const SEEN_KEY = "prime.installGuide.seen";

function isInstalled(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone === true);
}

declare global {
  interface Window {
    /** Kept by the script in app/[locale]/layout.tsx, which runs before React. */
    __primeInstall?: InstallPromptEvent | null;
  }
}

/** The browser's install prompt, kept from the moment Chrome offers it, even before hydration. */
function useInstallPrompt(): InstallPromptEvent | null {
  const [event, setEvent] = useState<InstallPromptEvent | null>(null);
  useEffect(() => {
    const read = () => setEvent(window.__primeInstall ?? null);
    read();
    window.addEventListener("prime-install", read);
    return () => window.removeEventListener("prime-install", read);
  }, []);
  return event;
}

function GuideDrawer({ open, onOpenChange, t }: { open: boolean; onOpenChange: (open: boolean) => void; t: InstallText }) {
  const prompt = useInstallPrompt();
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the user agent is only known in the browser
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setInstalled(isInstalled());
  }, [open]);

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    // a prompt works once; Chrome offers a new one later if it was dismissed
    window.__primeInstall = null;
    onOpenChange(false);
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t.title}</DrawerTitle>
          <DrawerDescription>{t.description}</DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-2 px-4 text-sm">
          {installed ? (
            <p className="text-muted-foreground">{t.installed}</p>
          ) : ios ? (
            <ol className="flex list-decimal flex-col gap-1 pl-5">
              <li>{t.iosStep1}</li>
              <li>{t.iosStep2}</li>
            </ol>
          ) : prompt ? null : (
            <p className="text-muted-foreground">{t.androidMenu}</p>
          )}
        </div>
        <DrawerFooter>
          {!installed && !ios && prompt && (
            <Button className="h-11" onClick={install}>
              <DownloadIcon /> {t.install}
            </Button>
          )}
          <Button variant="outline" className="h-11" onClick={() => onOpenChange(false)}>
            {t.notNow}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

/** Opens once, on a phone that has not installed Prime; mounted by the app shell. */
export function InstallGuideOnce({ t }: { t: InstallText }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // rendered on phones only (components/app-shell.tsx)
    if (localStorage.getItem(SEEN_KEY) || isInstalled()) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- decided once after hydration
    setOpen(true);
  }, []);
  function change(next: boolean) {
    setOpen(next);
    if (!next) localStorage.setItem(SEEN_KEY, "1");
  }
  return <GuideDrawer open={open} onOpenChange={change} t={t} />;
}

/** The guide again, from Settings → Profile. */
export function InstallGuideButton({ t }: { t: InstallText }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" className="self-start" onClick={() => setOpen(true)}>
        <DownloadIcon /> {t.open}
      </Button>
      <GuideDrawer open={open} onOpenChange={setOpen} t={t} />
    </>
  );
}
