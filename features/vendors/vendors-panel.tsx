"use client";

import { useState } from "react";
import { PlusIcon, StoreIcon } from "lucide-react";
import { FormSheetContent } from "@/components/device";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { PhoneIcon } from "lucide-react";
import { telHref } from "./vendor.rules";
import type { Messages } from "@/lib/i18n/messages";
import { saveVendor, setVendorActive } from "./vendor.actions";
import type { Vendor } from "./vendor.queries";
import { useSaveAction } from "@/hooks/use-save-action";

export interface VendorText {
  t: Messages["vendors"];
  common: Messages["common"];
  errors: Messages["errors"];
}

export function VendorsPanel({ vendors, text }: { vendors: Vendor[]; text: VendorText }) {
  const { t, common } = text;
  const [editing, setEditing] = useState<Vendor | "new" | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const shown = vendors.filter((v) => showInactive || v.active);
  const inactiveCount = vendors.filter((v) => !v.active).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Button onClick={() => setEditing("new")}>
          <PlusIcon /> {t.add}
        </Button>
        {inactiveCount > 0 && (
          <label className="flex min-h-12 items-center gap-2 text-sm md:min-h-0">
            <Switch checked={showInactive} onCheckedChange={setShowInactive} />
            {common.showInactive} ({inactiveCount})
          </label>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={<StoreIcon />} caption={t.empty} />
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {shown.map((vendor) => (
            <li key={vendor.appId} className="flex items-center">
              <button
                type="button"
                onClick={() => setEditing(vendor)}
                className="flex min-h-12 min-w-0 flex-1 flex-col gap-1 px-3 py-2 text-left outline-none first:rounded-t-xl last:rounded-b-xl hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-center gap-2 text-sm">
                  <span className={vendor.active ? "" : "text-muted-foreground"}>{vendor.name}</span>
                  {!vendor.active && <Badge variant="secondary">{common.inactive}</Badge>}
                </span>
                {(vendor.type || vendor.phone) && <span className="text-xs text-muted-foreground">{[vendor.type, vendor.phone].filter(Boolean).join(" · ")}</span>}
              </button>
              {telHref(vendor.phone) && (
                <a href={telHref(vendor.phone)!} aria-label={t.call.replace("{name}", vendor.name)} className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                  <PhoneIcon className="size-4" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && <VendorForm key={editing === "new" ? "new" : editing.appId} vendor={editing === "new" ? null : editing} text={text} onDone={() => setEditing(null)} />}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}

const fieldNames = ["name", "type", "phone", "address", "notes"] as const;
const limits = { name: 60, type: 40, phone: 30, address: 200, notes: 200 };

function VendorForm({ vendor, text, onDone }: { vendor: Vendor | null; text: VendorText; onDone: () => void }) {
  const { t, common, errors } = text;
  const [values, setValues] = useState(() => ({ name: vendor?.name ?? "", type: vendor?.type ?? "", phone: vendor?.phone ?? "", address: vendor?.address ?? "", notes: vendor?.notes ?? "" }));
  const { result, pending, run } = useSaveAction(onDone, common.saved);
  const fields = fieldErrorsOf(result);
  const nameError = fields.name?.includes("taken") ? t.errors.taken : fields.name ? errors.VALIDATION : undefined;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => saveVendor(vendor?.appId ?? null, values));
      }}
      className="flex min-h-full flex-col"
      noValidate
    >
      <SheetHeader>
        <SheetTitle>{vendor ? t.edit : t.add}</SheetTitle>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        {fieldNames.map((field) => {
          const error = field === "name" ? nameError : undefined;
          return (
            <Field key={field} id={`vendor-${field}`} label={t[field]} hint={field === "name" ? undefined : common.optional} error={error}>
              <Input
                id={`vendor-${field}`}
                type={field === "phone" ? "tel" : "text"}
                value={values[field]}
                onChange={(e) => setValues((v) => ({ ...v, [field]: e.target.value }))}
                maxLength={limits[field]}
                required={field === "name"}
                {...describedBy(`vendor-${field}`, error, field === "name" ? undefined : common.optional)}
              />
            </Field>
          );
        })}
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        <Button type="submit" disabled={pending}>
          {pending ? common.saving : common.saveAs.vendor}
        </Button>
        {vendor && (
          <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => setVendorActive(vendor.appId, !vendor.active))}>
            {vendor.active ? common.deactivate : common.activate}
          </Button>
        )}
      </SheetFooter>
    </form>
  );
}
