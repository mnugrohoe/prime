"use client";

import { useState } from "react";
import { cn } from "cn";
import type { LogoSource } from "@/lib/account-logos";

// A bank's or wallet's logo on the account card (DESIGN.md §9 "Account cards"): tries each source in turn
// (lib/account-logos.ts) and shows `fallback` when none loads, such as a brand Brandfetch does not know
// or a phone that is offline. The logos are drawn for a light page, so a soft white radial glow sits
// behind them in both themes (owner preference 2026-12-06: no white plate).

export function BrandLogo({ sources, alt, fallback }: { sources: LogoSource[]; alt: string; fallback: React.ReactNode }) {
  const key = sources.map((s) => s.src).join(" ");
  const [failed, setFailed] = useState({ key, count: 0 });
  const tried = failed.key === key ? failed.count : 0;
  const source = sources[tried];
  if (!source) return fallback;

  const next = () => setFailed({ key, count: tried + 1 });
  return (
    <span
      className={cn(
        "relative isolate flex h-9 shrink-0 items-center",
        // a soft white glow behind the logo, solid in the middle and gone at the edge, drawn outside the
        // logo's box so it takes no room from the balance; a little dimmer on the darker cards of dark mode
        "before:absolute before:-inset-x-6 before:-inset-y-3 before:-z-10 before:content-['']",
        "before:bg-[radial-gradient(closest-side,rgb(255_255_255/0.95)_50%,rgb(255_255_255/0.52)_75%,transparent)]",
        "dark:before:bg-[radial-gradient(closest-side,rgb(255_255_255/0.85)_50%,rgb(255_255_255/0.47)_75%,transparent)]",
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Brandfetch's address must be used as it is; the local SVGs need no resizing */}
      <img
        key={source.src}
        src={source.src}
        alt={alt}
        width={source.width}
        height={source.height}
        // Brandfetch checks where a request comes from; this is the browser default, stated so it stays
        referrerPolicy="strict-origin-when-cross-origin"
        decoding="async"
        onError={next}
        // an image that failed before React took over the page fires no onError
        ref={(img) => {
          if (img?.complete && img.naturalWidth === 0) next();
        }}
        className={cn("w-auto max-w-20 object-contain", source.shape === "square" ? "h-7" : "h-5")}
      />
    </span>
  );
}
