"use client";

import { useState } from "react";
import { cn } from "cn";
import type { LogoSource } from "@/lib/account-logos";

// A bank's or wallet's logo on the account card (DESIGN.md §9 "Account cards"): tries each source in turn
// (lib/account-logos.ts) and shows `fallback` when none loads, such as a brand Brandfetch does not know
// or a phone that is offline. No background of its own: the card draws a light shape under the logo's
// fixed place (components/account-card.tsx), which also keeps the card from moving while a logo loads.
// A square mark is 36 px (owner 2026-12-08, audit 011: CIMB read too small; the package has no plain
// horizontal CIMB Niaga wordmark, only the Syariah one).

export function BrandLogo({ sources, alt, fallback }: { sources: LogoSource[]; alt: string; fallback: React.ReactNode }) {
  const key = sources.map((s) => s.src).join(" ");
  const [failed, setFailed] = useState({ key, count: 0 });
  const tried = failed.key === key ? failed.count : 0;
  const source = sources[tried];
  if (!source) return fallback;

  const next = () => setFailed({ key, count: tried + 1 });
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Brandfetch's address must be used as it is; the local SVGs need no resizing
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
      className={cn("w-auto max-w-18 object-contain", source.shape === "square" ? "h-9" : "h-5")}
    />
  );
}
