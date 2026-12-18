"use client";

import { SessionList, type SessionView } from "@/features/auth/client";
import { useState, useTransition } from "react";
import { PlusIcon, UsersIcon } from "lucide-react";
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
import { Separator } from "@/components/ui/separator";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import type { ActionResult } from "@/lib/action-result";
import type { Messages } from "@/lib/i18n/messages";
import { roles, type Role } from "@/lib/roles";
import {
  createMember,
  endSessionsOf,
  revokeMemberSession,
  resetMemberPassword,
  saveMember,
  sendMemberLogin,
  sendMemberReset,
  setMemberLocked,
} from "./member.actions";
import { loginPersonValues, PASSWORD_MIN, rolesToGive } from "./member.rules";
import { EmptyState } from "@/components/states";
import { PasswordInput } from "@/components/password-input";

// Settings → Members (F8): every login with its role, person and state; a sheet to add or edit one.

/** A login as the panel needs it; times already formatted for the viewer. */
export interface MemberView {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  person: (typeof loginPersonValues)[number] | null;
  email: string | null;
  receiveEmail: boolean;
  locked: boolean;
  failedAttempts: number;
  /** "17 Dec 2026, 14:05" in the reader's language, or null for never. */
  lastLogin: string | null;
  unlockRequested: boolean;
  /** The devices signed in to this login. */
  sessions: SessionView[];
}

export interface MembersText {
  t: Messages["members"];
  common: Messages["common"];
  roles: Messages["roles"];
  people: Messages["people"];
  errors: Messages["errors"];
  sessions: Messages["settings"]["security"]["sessions"];
}

export function MembersPanel({ members, selfId, text }: { members: MemberView[]; selfId: string; text: MembersText }) {
  const { t, roles: roleNames, people } = text;
  const [editing, setEditing] = useState<MemberView | "new" | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <Button className="self-start" onClick={() => setEditing("new")}>
        <PlusIcon /> {t.add}
      </Button>

      {members.length === 0 ? (
        <EmptyState icon={<UsersIcon />} caption={t.add} />
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {members.map((member) => (
            <li key={member.id}>
              <button
                type="button"
                onClick={() => setEditing(member)}
                className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2.5 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring first:rounded-t-xl last:rounded-b-xl"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {member.displayName}
                    {member.id === selfId && <Badge variant="outline">{t.you}</Badge>}
                    {member.locked && <Badge variant="destructive">{t.locked}</Badge>}
                    {member.unlockRequested && <Badge variant="destructive">{t.unlockRequested}</Badge>}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {[`@${member.username}`, member.person ? people[member.person] : null, member.email].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-0.5">
                  <Badge variant="secondary">{roleNames[member.role]}</Badge>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {member.lastLogin ? t.lastLogin.replace("{time}", member.lastLogin) : t.neverSignedIn}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && (
            <MemberForm
              key={editing === "new" ? "new" : editing.id}
              // the list's current row, so a signed-out device leaves the open sheet too
              member={editing === "new" ? null : (members.find((m) => m.id === editing.id) ?? editing)}
              isSelf={editing !== "new" && editing.id === selfId}
              viewerRole={members.find((m) => m.id === selfId)?.role ?? "ADMIN"}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </FormSheetContent>
      </Sheet>
    </div>
  );
}

function MemberForm({
  member,
  isSelf,
  viewerRole,
  text,
  onDone,
}: {
  member: MemberView | null;
  isSelf: boolean;
  viewerRole: Role;
  text: MembersText;
  onDone: () => void;
}) {
  const { t, common, roles: roleNames, people, errors } = text;
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState(member?.displayName ?? "");
  const [role, setRole] = useState<Role>(member?.role ?? "MEMBER");
  const [person, setPerson] = useState<MemberView["person"]>(member?.person ?? null);
  const [email, setEmail] = useState(member?.email ?? "");
  const [receiveEmail, setReceiveEmail] = useState(member?.receiveEmail ?? false);
  const [password, setPassword] = useState("");
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirmLogin, setConfirmLogin] = useState(false);
  const fields = fieldErrorsOf(result);

  const reason = (field: string) => fields[field]?.[0];
  const usernameError = reason("username") === "taken" ? t.errors.taken : reason("username") ? t.errors.username : undefined;
  const nameError = reason("displayName") ? errors.VALIDATION : undefined;
  const roleError =
    reason("role") === "self" ? t.errors.self : reason("role") === "lastManager" ? t.errors.lastManager : undefined;
  const personError = reason("person") ? t.errors.required : undefined;
  const emailError = reason("email") === "taken" ? t.errors.emailTaken : reason("email") ? errors.VALIDATION : undefined;
  const passwordError = reason("password") ? t.errors.short : undefined;
  const otherError =
    result && !result.ok && !result.error.details?.fields
      ? (result.error.details?.reason === "self"
          ? t.errors.self
          : result.error.details?.reason === "lastManager"
            ? t.errors.lastManager
            : result.error.details?.reason === "above"
              ? t.errors.above
              : (errors[result.error.code] ?? errors.STORAGE))
      : undefined;

  function run(action: () => Promise<ActionResult<unknown>>, done: string, close = true) {
    startTransition(async () => {
      const saved = await action();
      setResult(saved);
      if (!saved.ok) return;
      toast.add({ title: done, type: "success" });
      if (close) onDone();
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const details = { displayName, role, person, email };
    if (member) {
      run(() => saveMember(member.id, { ...details, receiveEmail }), common.saved);
      return;
    }
    // a new member with an email gets the login details at once; the toast says whether they went
    startTransition(async () => {
      const saved = await createMember({ ...details, username, password });
      setResult(saved);
      if (!saved.ok) return;
      const { emailed } = saved.data;
      if (emailed === false) toast.add({ title: t.addedNotEmailed, type: "warning" });
      else toast.add({ title: emailed ? t.addedEmailed : common.saved, type: "success" });
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col" noValidate>
      <SheetHeader>
        <SheetTitle>{member ? t.edit : t.add}</SheetTitle>
        {member && <SheetDescription>@{member.username}</SheetDescription>}
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        {!member && (
          <Field id="m-username" label={t.username} hint={t.usernameHint} error={usernameError}>
            <Input
              id="m-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              maxLength={32}
              required
              {...describedBy("m-username", usernameError, t.usernameHint)}
            />
          </Field>
        )}
        <Field id="m-name" label={t.displayName} error={nameError}>
          <Input id="m-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} required {...describedBy("m-name", nameError)} />
        </Field>
        <Field id="m-role" label={t.role} hint={t.roleHints[role]} error={roleError}>
          <ChoiceSelect
            id="m-role"
            value={role}
            onValueChange={setRole}
            disabled={isSelf}
            // only the roles this viewer may give; a login's own role stays listed so its form still reads right
            choices={roles.filter((r) => r === role || rolesToGive(viewerRole).includes(r)).map((r) => ({ value: r, label: roleNames[r] }))}
            {...describedBy("m-role", roleError, t.roleHints[role])}
          />
        </Field>
        <Field id="m-person" label={t.person} hint={t.personHint} error={personError}>
          <ChoiceSelect<MemberView["person"]>
            id="m-person"
            value={person}
            onValueChange={setPerson}
            choices={[{ value: null, label: common.none }, ...loginPersonValues.map((p) => ({ value: p, label: people[p] }))]}
            {...describedBy("m-person", personError, t.personHint)}
          />
        </Field>
        <Field id="m-email" label={t.email} hint={t.emailHint} error={emailError}>
          <Input
            id="m-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
            maxLength={200}
            {...describedBy("m-email", emailError, t.emailHint)}
          />
        </Field>
        {member && (
          <label className="flex items-center justify-between gap-4 text-sm">
            {t.receiveEmail}
            <Switch checked={receiveEmail && email.trim() !== ""} disabled={email.trim() === ""} onCheckedChange={setReceiveEmail} />
          </label>
        )}
        {!member && (
          <Field id="m-password" label={t.password} hint={t.passwordHint} error={passwordError}>
            <PasswordInput
              id="m-password"
              showLabel={common.showPassword}
              hideLabel={common.hidePassword}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={PASSWORD_MIN}
              required
              {...describedBy("m-password", passwordError, t.passwordHint)}
            />
          </Field>
        )}
        {otherError && (
          <p role="alert" className="text-sm text-destructive">
            {otherError}
          </p>
        )}
        <Button type="submit" className="self-start" disabled={pending}>
          {pending ? common.saving : common.saveAs.member}
        </Button>
      </div>

      {member && (
        <SheetFooter className="gap-4">
          <Separator />
          <h3 className="text-sm font-medium">{t.security}</h3>
          {member.failedAttempts > 0 && (
            <p className="text-xs text-muted-foreground">{t.failedAttempts.replace("{count}", String(member.failedAttempts))}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {member.locked ? (
              <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => setMemberLocked(member.id, false), common.saved)}>
                {t.unlock}
              </Button>
            ) : (
              !isSelf && (
                <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => setMemberLocked(member.id, true), common.saved)}>
                  {t.lock}
                </Button>
              )
            )}
            {!isSelf && (
              <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => endSessionsOf(member.id), t.endSessionsDone, false)}>
                {t.endSessions}
              </Button>
            )}
            {!isSelf && member.email && (
              <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirmLogin(true)}>
                {t.sendLogin}
              </Button>
            )}
            {!isSelf && member.email && (
              <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => sendMemberReset(member.id), t.resetSent, false)}>
                {t.sendReset}
              </Button>
            )}
          </div>
          <SessionList sessions={member.sessions} revoke={revokeMemberSession.bind(null, member.id)} t={text.sessions} />
          {!isSelf && (
            <div className="flex flex-col gap-2">
              <Field id="m-new-password" label={t.newPassword} hint={t.passwordHint} error={passwordError}>
                <div className="flex gap-2">
                  <PasswordInput
                    id="m-new-password"
                    showLabel={common.showPassword}
                    hideLabel={common.hidePassword}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={PASSWORD_MIN}
                    {...describedBy("m-new-password", passwordError, t.passwordHint)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending || password.length === 0}
                    onClick={() =>
                      run(async () => {
                        const done = await resetMemberPassword(member.id, password);
                        if (done.ok) setPassword("");
                        return done;
                      }, t.passwordSet, false)
                    }
                  >
                    {t.setPassword}
                  </Button>
                </div>
              </Field>
            </div>
          )}
          <AlertDialog open={confirmLogin} onOpenChange={(open) => !pending && setConfirmLogin(open)}>
            <AlertDialogContent size="sm">
              <AlertDialogHeader>
                <AlertDialogTitle>{t.sendLoginTitle}</AlertDialogTitle>
                <AlertDialogDescription>{t.sendLoginBody.replace("{email}", member.email ?? "")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={pending}>{common.cancel}</AlertDialogCancel>
                <Button
                  disabled={pending}
                  onClick={() =>
                    run(async () => {
                      const done = await sendMemberLogin(member.id);
                      setConfirmLogin(false);
                      return done;
                    }, t.loginSent, false)
                  }
                >
                  {pending ? common.saving : t.sendLogin}
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </SheetFooter>
      )}
    </form>
  );
}
