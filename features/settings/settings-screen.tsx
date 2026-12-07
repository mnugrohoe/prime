import { cn } from "cn";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeftIcon, DownloadIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/reui/alert";
import { getDevice } from "@/lib/device";
import { buttonVariants } from "@/components/ui/button";
import { readAppSettings } from "@/lib/app-settings";
import { serverEnv } from "@/lib/env";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import type { Messages } from "@/lib/i18n/messages";
import {
  SETTINGS_HOME,
  sectionFromSlug,
  settingsPath,
  settingsSections,
  type SettingsSection,
} from "@/lib/settings-sections";
import { requireAccess, type CurrentUser } from "@/features/auth";
import { findUserById, findUserSettings, listMembers, MembersPanel } from "@/features/users";
import { latestLogs } from "@/lib/app-log";
import { listAccounts } from "@/features/accounts";
import { AnalyticsAccountsPanel, listAnalyticsAccounts, spentIdr } from "@/features/analytics-accounts";
import { CategoriesPanel, listCategories } from "@/features/categories";
import { getRates } from "@/features/exchange-rates";
import { getLedger } from "@/features/transactions";
import { toIdr } from "@/lib/money";
import { AlertsForm } from "./alerts-form";
import { DeveloperPanel } from "./developer-panel";
import { TestEmailForm } from "./test-email-form";
import { EmailSenderForm } from "./email-sender-form";
import { jobs, latestJobRuns } from "./job-run.model";
import { ProfileForm } from "./profile-form";
import { InstallGuideButton } from "./install-guide";
import { DeviceChoice } from "./device-choice";
import { getDevicePreference } from "@/lib/device";
import { SecurityForm } from "./security-form";
import { SheetsForm } from "./sheets-form";
import { getSyncStatus, SyncPanel } from "@/features/sync";
import { ApiKeysPanel, canRevoke, grantableRoles, keyState, listKeys, seesAllKeys } from "@/features/api-keys";

// Settings (F9, docs/02-DESIGN.md §3.4): one page per section, listed in the sidebar while in
// Settings. Your account for everyone; household data for members, its management for Admins;
// Developer tools for Developers only (lib/roles.ts).

type SectionParams = Promise<{ section: string }>;

export function generateStaticParams() {
  return settingsSections.map((s) => ({ section: settingsPath(s.key).slice("/settings/".length) }));
}

/** Title and line under it, per section. */
function heading(t: Messages["settings"], section: SettingsSection): { title: string; description: string } {
  const key = section === "emailSender" ? "email" : section === "spreadsheets" ? "sheets" : section;
  return t[key];
}

export async function generateMetadata({ params }: { params: SectionParams }): Promise<Metadata> {
  const section = sectionFromSlug((await params).section);
  const { settings } = await getMessages();
  return { title: section ? `${heading(settings, section).title} · ${settings.title}` : settings.title };
}

/** `/settings` opens the first section. */
export async function SettingsHome(): Promise<never> {
  redirect(localizePath(await getLocale(), settingsPath(SETTINGS_HOME)));
}

/** dd/MM/yyyy HH:mm in the user's time zone (Q47). */
function formatDateTime(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("day")}/${part("month")}/${part("year")} ${part("hour")}:${part("minute")}`;
}

/** The service account address to share spreadsheets with; empty when the environment lacks it. */
function serviceAccountEmail(): string {
  try {
    return serverEnv("sheets").GOOGLE_SERVICE_ACCOUNT_EMAIL;
  } catch {
    return "";
  }
}

export async function SettingsScreen({ params }: { params: SectionParams }) {
  const section = sectionFromSlug((await params).section);
  if (!section) notFound();
  const access = settingsSections.find((s) => s.key === section)?.access ?? "developer";
  const [messages, user, device, locale] = await Promise.all([getMessages(), requireAccess(access), getDevice(), getLocale()]);
  const t = messages.settings;
  const { title, description } = heading(t, section);

  return (
    // Categories is a table on a computer: it gets the width for its columns
    <div className={cn("flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8", section === "categories" ? "max-w-5xl" : "max-w-2xl")}>
      {/* a phone has no sidebar: back to the More page, where every setting is listed */}
      {device === "phone" && (
        <Link
          href={localizePath(locale, "/more")}
          className="-mb-3 -ml-2 flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeftIcon className="size-4" /> {messages.nav.tabs.more}
        </Link>
      )}
      {/* Categories draws its own header, to put Add beside the title (antislop audit 004 #2) */}
      {section !== "categories" && (
        <header className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </header>
      )}
      <SectionBody section={section} user={user} messages={messages} heading={{ title, description }} />
    </div>
  );
}

async function SectionBody({
  section,
  user,
  messages,
  heading,
}: {
  section: SettingsSection;
  user: CurrentUser;
  messages: Messages;
  heading: { title: string; description: string };
}) {
  const t = messages.settings;
  const errors = messages.errors;

  switch (section) {
    case "profile":
    case "alerts": {
      const own = await findUserSettings(user.id);
      if (!own) throw new Error("signed-in user has no row");
      return section === "profile" ? (
        <>
          <ProfileForm values={own} timeZones={Intl.supportedValuesOf("timeZone")} t={t} errors={errors} />
          <section aria-labelledby="install-app" className="flex flex-col gap-2 border-t pt-6">
            <h2 id="install-app" className="text-sm font-medium">
              {t.install.title}
            </h2>
            <p className="text-sm text-muted-foreground">{t.install.description}</p>
            <InstallGuideButton t={t.install} />
          </section>
          <section aria-labelledby="device-layout" className="flex flex-col gap-2 border-t pt-6">
            <h2 id="device-layout" className="text-sm font-medium">
              {t.device.title}
            </h2>
            <p className="text-sm text-muted-foreground">{t.device.description}</p>
            <DeviceChoice value={await getDevicePreference()} t={t.device} />
          </section>
        </>
      ) : (
        <AlertsForm values={own} t={t} errors={errors} />
      );
    }
    case "security":
      return <SecurityForm t={t} errors={errors} toggle={messages.common} />;
    case "categories":
      return (
        <CategoriesPanel
          categories={await listCategories()}
          usage={(await getLedger()).categoryUse}
          heading={heading}
          text={{ t: messages.categories, common: messages.common, types: messages.transactionTypes, errors }}
        />
      );
    case "analyticsAccounts": {
      const [analytics, ledger, accounts, rates, own] = await Promise.all([
        listAnalyticsAccounts(),
        getLedger(),
        listAccounts(),
        getRates(),
        findUserSettings(user.id),
      ]);
      const currencyOf = new Map(accounts.map((a) => [a.appId, a.currency]));
      const spent: Record<string, number> = {};
      for (const [id, byAccount] of Object.entries(ledger.analytics)) {
        spent[id] = spentIdr(
          Object.entries(byAccount).map(([accountId, signed]) => {
            const currency = currencyOf.get(accountId) ?? "IDR";
            return toIdr(signed, currency, rates[currency] ?? 0);
          }),
        );
      }
      return (
        <AnalyticsAccountsPanel
          accounts={analytics}
          spentIdr={spent}
          format={own?.numberFormat ?? "id"}
          locale={intlLocales[await getLocale()]}
          text={{ t: messages.analyticsAccounts, common: messages.common, errors }}
        />
      );
    }
    case "spreadsheets": {
      const [{ sheets }, sync] = await Promise.all([readAppSettings(["sheets"]), getSyncStatus()]);
      return (
        <div className="flex flex-col gap-4">
          {!sheets.spreadsheetId && sheets.shards.length === 0 && (
            <Alert variant="destructive" role="status">
              <TriangleAlertIcon aria-hidden />
              <AlertDescription className="text-foreground">{t.sheets.notSet}</AlertDescription>
            </Alert>
          )}
          <SheetsForm values={sheets} serviceAccount={serviceAccountEmail()} t={t} errors={errors} />
          {(sheets.spreadsheetId || sheets.shards.length > 0) && (
            <SyncPanel status={sync} locale={intlLocales[await getLocale()]} t={t.sync} errors={errors} />
          )}
        </div>
      );
    }
    case "emailSender": {
      const app = await readAppSettings(["email_enabled", "email_sender_address", "email_sender_name"]);
      return (
        <EmailSenderForm
          values={{ enabled: app.email_enabled, address: app.email_sender_address, name: app.email_sender_name }}
          t={t}
          errors={errors}
        />
      );
    }
    case "members": {
      const members = await listMembers();
      return (
        <MembersPanel
          selfId={user.id}
          members={members.map((m) => ({
            id: m.id,
            username: m.username,
            displayName: m.displayName,
            role: m.role,
            person: m.person,
            email: m.email,
            receiveEmail: m.receiveEmail,
            locked: m.locked,
            failedAttempts: m.failedAttempts,
            lastLogin: m.lastLoginAt ? formatDateTime(m.lastLoginAt, user.timezone) : null,
            unlockRequested: m.unlockRequested,
          }))}
          text={{ t: messages.members, common: messages.common, roles: messages.roles, people: messages.people, errors }}
        />
      );
    }
    case "data":
      return (
        <div className="flex flex-col gap-2">
          <a href="/api/export/data" download className={buttonVariants({ variant: "outline", className: "self-start" })}>
            <DownloadIcon /> {t.data.download}
          </a>
          <p className="text-xs text-muted-foreground">{t.data.downloadHint}</p>
        </div>
      );
    case "apiKeys": {
      // your own keys; an Admin or Developer sees every key, to revoke one that leaked
      const keys = await listKeys(seesAllKeys(user.role) ? undefined : user.id);
      const grantable = grantableRoles(user.role);
      const now = new Date();
      const day = (date: Date) => formatDateTime(date.toISOString(), user.timezone).slice(0, 10);
      return (
        <ApiKeysPanel
          grantable={grantable}
          docsPath="/api/v1/openapi.json"
          keys={keys.map((key) => ({
            id: key.id,
            name: key.name,
            prefix: key.prefix,
            role: key.role,
            access: key.access,
            state: keyState(key, now),
            createdBy: key.createdByName,
            created: day(key.createdAt),
            lastUsed: key.lastUsedAt ? formatDateTime(key.lastUsedAt.toISOString(), user.timezone) : null,
            expires: key.expiresAt ? formatDateTime(key.expiresAt.toISOString(), user.timezone) : null,
            mine: key.createdBy === user.id,
            revocable: canRevoke(user, key),
          }))}
          text={{ t: messages.apiKeys, common: messages.common, roles: messages.roles, errors }}
        />
      );
    }
    case "developer": {
      const [runs, logs, own] = await Promise.all([latestJobRuns(), latestLogs(), findUserById(user.id)]);
      return (
        <div className="flex flex-col gap-6">
          <DeveloperPanel
            debugMode={own?.debugMode ?? false}
            logs={logs.map((log) => ({
              id: log.id,
              time: formatDateTime(log.createdAt, user.timezone),
              context: log.context,
              message: log.message,
            }))}
            t={t.developer}
            common={messages.common}
            errors={errors}
          />
          <TestEmailForm defaultTo={own?.email ?? ""} t={t.developer.testMail} />
          <section aria-labelledby="job-runs" className="flex flex-col gap-2">
            <h2 id="job-runs" className="text-sm font-medium">
              {t.data.jobs}
            </h2>
            <ul className="flex flex-col divide-y rounded-xl border">
              {jobs.map((job) => {
                const run = runs[job];
                return (
                  <li key={job} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span>{t.data.job[job]}</span>
                    {run ? (
                      <span className={run.status === "FAILED" ? "text-destructive" : "text-muted-foreground"}>
                        {t.data.status[run.status]} · {t.data.ranAt}{" "}
                        <span className="tabular-nums">{formatDateTime(run.startedAt, user.timezone)}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">{t.data.never}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      );
    }
  }
}
