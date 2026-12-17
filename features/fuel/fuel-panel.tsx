"use client";

import { PageTabs } from "@/components/page-tabs";
import { useState } from "react";
import Link from "next/link";
import { FuelIcon, PlusIcon } from "lucide-react";
import { ChoiceSelect } from "@/components/choice-select";
import { FormSheetContent } from "@/components/device";
import { SenText } from "@/components/money";
import { EmptyState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { localizePath, type Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import { FuelHistory } from "./fuel-history";
import type { FuelLog, FuelType } from "./fuel.queries";
import { TypeForm, FillForm } from "./fuel-forms";

export interface FuelText {
  t: Messages["fuel"];
  common: Messages["common"];
  errors: Messages["errors"];
}

export interface Choice {
  appId: string;
  name: string;
  active: boolean;
}

export interface Shared {
  types: FuelType[];
  vehicles: Choice[];
  accounts: Choice[];
  /** Every entry, newest first: the history, and what a new one starts from. */
  logs: FuelLog[];
  today: string;
  timeZone: string;
  format: NumberFormat;
  locale: string;
  text: FuelText;
}

type Editing = { kind: "log"; log: FuelLog | null; assetAppId?: string } | { kind: "type"; type: FuelType | null };

export function FuelPanel({ openLog, openAsset, route, ...shared }: Shared & { openLog: string | null; openAsset: string | null; route: Locale }) {
  const { logs, types, vehicles, format, locale, text } = shared;
  const { t } = text;
  const [editing, setEditing] = useState<Editing | null>(() => {
    const log = logs.find((l) => l.appId === openLog);
    if (log) return { kind: "log", log };
    return openAsset && types.length > 0 ? { kind: "log", log: null, assetAppId: openAsset } : null;
  });
  // the vehicle looked at: the one asked for, else the last filled
  const [vehicleId, setVehicleId] = useState(
    () => logs.find((l) => l.appId === openLog)?.assetAppId ?? openAsset ?? logs[0]?.assetAppId ?? vehicles.find((v) => v.active)?.appId ?? vehicles[0]?.appId ?? "",
  );
  const mine = logs.filter((l) => l.assetAppId === vehicleId);
  const km = mine.length ? Math.max(...mine.map((l) => l.odometerKm)) : null;
  const row = "flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring";
  const money = (value: number) => <SenText format={format}>{formatMoney(value, "IDR", format)}</SenText>;

  if (vehicles.length === 0) return <EmptyState icon={<FuelIcon />} caption={t.noVehicles} />;

  return (
    <div className="flex flex-col gap-6">
      {/* the fills you log every week first; fuel types and their prices are set-up, in their own tab (2026-12-17) */}
      <PageTabs label={t.fills} tabs={[{ key: "fills", label: t.fills, content: (
      <section aria-labelledby="fills" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-end gap-4">
          <h2 id="fills" className="sr-only">
            {t.fills}
          </h2>
          <Button disabled={types.length === 0} onClick={() => setEditing({ kind: "log", log: null, assetAppId: vehicleId })}>
            <PlusIcon /> {t.add}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {vehicles.length > 1 && (
            <div className="w-full sm:w-64">
              <ChoiceSelect id="fuel-shown" aria-label={t.vehicle} value={vehicleId} onValueChange={setVehicleId} choices={vehicles.map((v) => ({ value: v.appId, label: v.name }))} />
            </div>
          )}
          {km !== null && <span className="text-sm text-muted-foreground tabular-nums">{t.lastReading.replace("{n}", new Intl.NumberFormat(locale).format(km))}</span>}
          <Link href={localizePath(route, `/assets/${vehicleId}`)} className="flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:underline md:min-h-8">
            {t.vehicleDetails}
          </Link>
        </div>
        {mine.length === 0 ? (
          <EmptyState icon={<FuelIcon />} caption={t.empty} />
        ) : (
          <FuelHistory key={vehicleId} logs={mine} types={types} format={format} locale={locale} text={text} onEdit={(log) => setEditing({ kind: "log", log })} />
        )}
      </section>
      ) }, { key: "types", label: t.types, content: (
      <section aria-labelledby="fuel-types" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-end gap-4">
          <h2 id="fuel-types" className="sr-only">
            {t.types}
          </h2>
          <Button variant="outline" onClick={() => setEditing({ kind: "type", type: null })}>
            <PlusIcon /> {t.addType}
          </Button>
        </div>
        {types.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noTypes}</p>
        ) : (
          <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
            {types.map((type) => (
              <li key={type.appId}>
                <button type="button" onClick={() => setEditing({ kind: "type", type })} className={row}>
                  <span className="min-w-0 flex-1 truncate text-sm">{type.name}</span>
                  <span className="text-sm tabular-nums text-muted-foreground">{money(type.pricePerLiter)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      ) }]} />

      <Sheet open={editing !== null} onOpenChange={(value) => !value && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing?.kind === "type" && <TypeForm key={editing.type?.appId ?? "new"} type={editing.type} format={format} text={text} onDone={() => setEditing(null)} />}
          {editing?.kind === "log" && (
            // the list turns to the vehicle just saved, or the save would look lost
            <FillForm key={editing.log?.appId ?? "new"} log={editing.log} assetAppId={editing.assetAppId} {...shared} onDone={() => setEditing(null)} onSaved={setVehicleId} />
          )}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}
