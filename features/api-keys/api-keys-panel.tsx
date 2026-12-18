"use client";

import { useState, useTransition } from "react";
import { CheckIcon, CopyIcon, KeyRoundIcon, PlusIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import { EmptyState } from "@/components/states";
import type { ActionResult } from "@/lib/action-result";
import type { Messages } from "@/lib/i18n/messages";
import type { Role } from "@/lib/roles";
import { createApiKey, revokeApiKey } from "./api-key.actions";
import {
  lifetimePresets,
  lifetimeSchema,
  lifetimeUnits,
  type KeyAccess,
  type KeyLifetime,
  type KeyState,
  type LifetimePreset,
  type LifetimeUnit,
} from "./api-key.rules";

// Settings → API keys (docs/18-REST-API.md §2): every key with its role, access and state; a sheet to
// make one, which shows the new key once with a copy button; revoke behind a confirmation.

/** A key as the panel needs it; times already formatted for the viewer. */
export interface ApiKeyView {
  id: string;
  name: string;
  prefix: string;
  role: Role;
  access: KeyAccess;
  state: KeyState;
  createdBy: string;
  created: string;
  /** Null: never used. */
  lastUsed: string | null;
  /** "17 Dec 2026, 14:05" in the reader's language; null: never expires. */
  expires: string | null;
  /** The viewer made it. An Admin or Developer also sees everyone else's. */
  mine: boolean;
  /** The viewer may revoke it: the key's role is not above theirs. */
  revocable: boolean;
}

export interface ApiKeysText {
  t: Messages["apiKeys"];
  common: Messages["common"];
  roles: Messages["roles"];
  errors: Messages["errors"];
}

const stateBadge = { active: "secondary", expired: "outline", revoked: "outline" } as const;

export function ApiKeysPanel({ keys, grantable, docsPath, text }: { keys: ApiKeyView[]; grantable: Role[]; docsPath: string; text: ApiKeysText }) {
  const { t, common, roles: roleNames } = text;
  const [making, setMaking] = useState(false);
  const [revoking, setRevoking] = useState<ApiKeyView | null>(null);
  const [pending, startTransition] = useTransition();

  function revoke(key: ApiKeyView) {
    startTransition(async () => {
      const done = await revokeApiKey(key.id);
      if (!done.ok) {
        toast.add({ title: text.errors[done.error.code] ?? text.errors.STORAGE, type: "error" });
        return;
      }
      toast.add({ title: t.revoked, type: "success" });
      setRevoking(null);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {t.usage}{" "}
        <a href={docsPath} className="text-foreground underline underline-offset-4" target="_blank" rel="noreferrer">
          {t.openapi}
        </a>
      </p>
      <Button className="self-start" onClick={() => setMaking(true)}>
        <PlusIcon /> {t.add}
      </Button>

      {keys.length === 0 ? (
        <EmptyState icon={<KeyRoundIcon />} caption={t.empty} />
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {keys.map((key) => (
            <li key={key.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2.5">
              <span className={`flex min-w-0 flex-col gap-0.5 ${key.state === "active" ? "" : "text-muted-foreground"}`}>
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {key.name}
                  <span className="font-mono text-xs text-muted-foreground">{key.prefix}…</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {[
                    key.mine ? t.made.replace("{date}", key.created) : t.madeBy.replace("{name}", key.createdBy).replace("{date}", key.created),
                    key.lastUsed ? t.lastUsed.replace("{time}", key.lastUsed) : t.neverUsed,
                    key.state === "active" ? (key.expires ? t.expires.replace("{date}", key.expires) : t.noExpiry) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{roleNames[key.role]}</Badge>
                <Badge variant="outline">{key.access === "write" ? t.accessWrite : t.accessRead}</Badge>
                {key.state !== "active" && <Badge variant={stateBadge[key.state]}>{t.state[key.state]}</Badge>}
                {key.state === "active" && key.revocable && (
                  <Button variant="outline" size="sm" onClick={() => setRevoking(key)}>
                    {t.revoke}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={making} onOpenChange={setMaking}>
        <FormSheetContent className="sm:max-w-md">{making && <NewKeyForm grantable={grantable} text={text} onDone={() => setMaking(false)} />}</FormSheetContent>
      </Sheet>

      <AlertDialog open={revoking !== null} onOpenChange={(open) => !pending && !open && setRevoking(null)}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.revokeTitle.replace("{name}", revoking?.name ?? "")}</AlertDialogTitle>
            <AlertDialogDescription>{t.revokeBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{common.cancel}</AlertDialogCancel>
            <Button variant="destructive" disabled={pending} onClick={() => revoking && revoke(revoking)}>
              {pending ? common.saving : t.revoke}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function NewKeyForm({ grantable, text, onDone }: { grantable: Role[]; text: ApiKeysText; onDone: () => void }) {
  const { t, roles: roleNames, errors } = text;
  const [name, setName] = useState("");
  // a key stands in for your password on the API: your own role unless you pick a lower one
  const [role, setRole] = useState<Role>(grantable[0] ?? "MEMBER");
  const [access, setAccess] = useState<KeyAccess>("read");
  const [preset, setPreset] = useState<LifetimePreset | "custom">("30d");
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<LifetimeUnit>("hours");
  const [result, setResult] = useState<ActionResult<{ key: string }> | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  const nameError = fields.name ? t.errors.name : undefined;
  const roleError = fields.role ? t.errors.above : undefined;
  const [lifetimeError, setLifetimeError] = useState<string | undefined>();
  const otherError = result && !result.ok && !result.error.details?.fields ? (errors[result.error.code] ?? errors.STORAGE) : undefined;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const lifetime: KeyLifetime = preset === "custom" ? { amount: Number(amount), unit } : lifetimePresets[preset];
    // errors on the form before the server (owner rule): the name, and a custom time out of range
    const checked = lifetimeSchema.safeParse(lifetime);
    setLifetimeError(checked.success ? undefined : checked.error.issues[0]?.message === "long" ? t.errors.long : t.errors.short);
    if (name.trim() === "") {
      setResult({ ok: false, error: { code: "VALIDATION", message: "Name", details: { fields: { name: ["required"] } } } });
      return;
    }
    if (!checked.success) return;
    startTransition(async () => setResult(await createApiKey({ name, role, access, lifetime })));
  }

  async function copy(key: string) {
    await navigator.clipboard.writeText(key);
    setCopied(true);
  }

  if (result?.ok) {
    const { key } = result.data;
    return (
      <div className="flex min-h-full flex-col">
        <SheetHeader>
          <SheetTitle>{t.shownOnceTitle}</SheetTitle>
          <SheetDescription>{t.shownOnceBody}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-6">
          <Field id="k-key" label={t.key}>
            <div className="flex gap-2">
              <Input id="k-key" readOnly value={key} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
              <Button type="button" variant="outline" onClick={() => copy(key)}>
                {copied ? <CheckIcon /> : <CopyIcon />} {copied ? t.copied : t.copy}
              </Button>
            </div>
          </Field>
          <Button type="button" className="self-start" onClick={onDone}>
            {t.stored}
          </Button>
        </div>
      </div>
    );
  }

  const roleHint = t.roleHints[role];
  const accessHint = access === "write" ? t.accessWriteHint : t.accessReadHint;
  const lifetimeHint = preset === "never" ? t.neverHint : preset === "custom" ? t.customHint : undefined;

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col" noValidate>
      <SheetHeader>
        <SheetTitle>{t.add}</SheetTitle>
        <SheetDescription>{t.addHint}</SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="k-name" label={t.name} hint={t.nameHint} error={nameError}>
          <Input id="k-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoComplete="off" {...describedBy("k-name", nameError, t.nameHint)} />
        </Field>
        <Field id="k-role" label={t.role} hint={roleHint} error={roleError}>
          <ChoiceSelect
            id="k-role"
            value={role}
            onValueChange={setRole}
            choices={grantable.map((r) => ({ value: r, label: roleNames[r] }))}
            {...describedBy("k-role", roleError, roleHint)}
          />
        </Field>
        <Field id="k-access" label={t.access} hint={accessHint}>
          <ChoiceSelect<KeyAccess>
            id="k-access"
            value={access}
            onValueChange={setAccess}
            choices={[
              { value: "read", label: t.accessRead },
              { value: "write", label: t.accessWrite },
            ]}
            {...describedBy("k-access", undefined, accessHint)}
          />
        </Field>
        <Field id="k-lifetime" label={t.lifetime} hint={preset === "custom" ? undefined : lifetimeHint}>
          <ChoiceSelect<LifetimePreset | "custom">
            id="k-lifetime"
            value={preset}
            onValueChange={setPreset}
            choices={[
              ...(Object.keys(lifetimePresets) as LifetimePreset[]).map((p) => ({ value: p, label: t.lifetimes[p] })),
              { value: "custom" as const, label: t.lifetimes.custom },
            ]}
            {...describedBy("k-lifetime", undefined, preset === "custom" ? undefined : lifetimeHint)}
          />
        </Field>
        {preset === "custom" && (
          <Field id="k-amount" label={t.customAmount} hint={lifetimeHint} error={lifetimeError}>
            <div className="flex gap-2">
              <Input
                id="k-amount"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/D/g, ""))}
                className="w-28"
                {...describedBy("k-amount", lifetimeError, lifetimeHint)}
              />
              <ChoiceSelect<LifetimeUnit>
                id="k-unit"
                aria-label={t.customUnit}
                value={unit}
                onValueChange={setUnit}
                choices={lifetimeUnits.map((u) => ({ value: u, label: t.units[u] }))}
              />
            </div>
          </Field>
        )}
        {otherError && (
          <p role="alert" className="text-sm text-destructive">
            {otherError}
          </p>
        )}
        <Button type="submit" className="self-start" disabled={pending}>
          {pending ? t.making : t.make}
        </Button>
      </div>
    </form>
  );
}
