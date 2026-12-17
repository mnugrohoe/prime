"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// One job per tab, for a page that held several (owner 2026-12-17). Panels stay mounted, so what is typed in
// one is still there on the way back.

export function PageTabs({ label, tabs }: { label: string; tabs: { key: string; label: string; content: React.ReactNode }[] }) {
  return (
    <Tabs defaultValue={tabs[0]?.key} className="flex flex-col gap-4">
      <TabsList aria-label={label} className="max-w-full justify-start overflow-x-auto">
        {tabs.map((tab) => (
          <TabsTrigger key={tab.key} value={tab.key} className="min-h-11 md:min-h-9">
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((tab) => (
        <TabsContent key={tab.key} value={tab.key} keepMounted className="flex flex-col gap-6 data-hidden:hidden">
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
