"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Long plan text cut to three lines, with a named button to read the rest when it is cut. */
export function ClampText({
  children,
  more,
  less,
  className,
}: {
  children: React.ReactNode;
  more: string;
  less: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setCut(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={cn("flex flex-col items-start gap-1", className)}>
      <div ref={box} className={cn("text-sm", !open && "line-clamp-3")}>
        {children}
      </div>
      {(cut || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="relative text-xs font-medium text-primary underline-offset-4 outline-none after:absolute after:-inset-3 hover:underline focus-visible:underline"
        >
          {open ? less : more}
        </button>
      )}
    </div>
  );
}
