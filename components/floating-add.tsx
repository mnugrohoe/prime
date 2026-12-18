"use client";

import { useEffect, useRef, useState } from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDevice } from "@/components/device";

// The round Add under the thumb on a phone (owner 2026-12-18, docs/02-DESIGN.md UX-A1, register C10 and C11): a
// list page keeps its Add in the header, and while that button has scrolled out of view the same Add floats at the
// bottom right, above the tab bar, where the eye's Z path ends and the thumb rests. A computer never shows it.

/** Watches the header's Add: `gone` is true while it is out of the window. Put `ref` on that button. */
export function useAddWatch() {
  const ref = useRef<HTMLButtonElement>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setGone(!entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, gone };
}

export function FloatingAdd({ label, onClick, show }: { label: string; onClick: () => void; show: boolean }) {
  const device = useDevice();
  if (device !== "phone" || !show) return null;
  return (
    <Button
      aria-label={label}
      onClick={onClick}
      className="fixed right-4 bottom-[calc(var(--bottom-bar,0px)+1rem)] z-30 size-14 rounded-full shadow-float [&_svg:not([class*='size-'])]:size-6"
    >
      <PlusIcon />
    </Button>
  );
}
