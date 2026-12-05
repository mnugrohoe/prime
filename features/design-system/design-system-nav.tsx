"use client";

import { useEffect, useState } from "react";
import { useDevice } from "@/components/device";
import type { Messages } from "@/lib/i18n/messages";
import { designGroups, type DesignSection } from "./design-system.sections";

// Contents of the design system page: a sticky list on desktop, a scrolling chip row on a phone.
// The section in view is marked (aria-current), so the reader always knows where they are.

type T = Messages["designSystem"];

export function DesignSystemNav({ t }: { t: T }) {
  // below the phone frame's sticky header; a desktop window has none
  const phone = useDevice() === "phone";
  const [current, setCurrent] = useState<DesignSection>("colors");

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setCurrent(visible[0].target.id as DesignSection);
      },
      { rootMargin: "-80px 0px -60% 0px" },
    );
    for (const group of designGroups) for (const id of group.sections) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const link = (id: DesignSection, chip: boolean) => (
    <a
      key={id}
      href={`#${id}`}
      aria-current={current === id ? "location" : undefined}
      className={
        chip
          ? "flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current]:border-primary aria-[current]:bg-sidebar-active aria-[current]:text-sidebar-active-foreground"
          : "block rounded-md px-2 py-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-sidebar-active aria-[current]:font-medium aria-[current]:text-sidebar-active-foreground"
      }
    >
      {t.sections[id].title}
    </a>
  );

  return (
    <>
      <nav aria-label={t.contents} className={`sticky ${phone ? "top-14" : "top-0"} z-10 -mx-4 flex gap-2 overflow-x-auto border-b bg-background px-4 py-2 lg:hidden`}>
        {designGroups.flatMap((group) => group.sections.map((id) => link(id, true)))}
      </nav>
      <nav aria-label={t.contents} className="sticky top-6 hidden max-h-[calc(100svh-3rem)] flex-col gap-4 overflow-y-auto lg:flex">
        <p className="text-xs font-medium text-muted-foreground">{t.contents}</p>
        {designGroups.map((group) => (
          <div key={group.key} className="flex flex-col gap-1">
            <p className="px-2 text-xs font-medium">{t.groups[group.key]}</p>
            {group.sections.map((id) => link(id, false))}
          </div>
        ))}
      </nav>
    </>
  );
}
