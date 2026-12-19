import { BackLink } from "@/components/back-link";
import { TitleWithTip } from "@/components/info-tip";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DownloadIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/reui/alert";
import { getDevice } from "@/lib/device";
import { buttonVariants } from "@/components/ui/button";
import { readAppSettings } from "@/lib/app-settings";
import { serverEnv } from "@/lib/env";
import { intlLocales, localizePath, type Locale } from "@/lib/i18n/config";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import type { Messages } from "@/lib/i18n/messages";
import {
  movedFromSettings,
  SETTINGS_HOME,
  sectionFromSlug,
  settingsPath,
  settingsSections,
  type SettingsSection,
} from "@/lib/settings-sections";
import { requireAccess, revokeOwnSession, sessionViews, type CurrentUser } from "@/features/auth";
import { SessionList } from "@/features/auth/client";
import { findUserById, findUserSettings, listMembers, MembersPanel } from "@/features/users";
import { latestLogs } from "@/lib/app-log";
import { readQueues } from "@/lib/queue-monitor";
import { QueueMonitor } from "./queue-monitor";
import { AlertsForm } from "./alerts-form";
import { pushPublicKey } from "@/features/reminders";
import { PushToggle, TestPush } from "@/features/reminders/client";
import { DeveloperPanel } from "./developer-panel";
import { ChangeHistory } from "./change-history";
import { readChanges } from "@/lib/change-log";
import { PageTabs } from "@/components/page-tabs";
import { TestEmailForm } from "./test-email-form";
import { AiCheckForm } from "./ai-check-form";
import { EmailSenderForm } from "./email-sender-form";
import { jobs, latestJobRuns } from "./job-run.model";
import { ProfileForm } from "./profile-form";
import { InstallGuideButton } from "./install-guide";
import { DeviceChoice } from "./device-choice";
import { ThemePicker } from "./theme-picker";
import { getDevicePreference } from "@/lib/device";
import { SecurityForm, SignOutOthers } from "./security-form";
import { SheetsForm } from "./sheets-form";
import { getSyncStatus, SyncPanel } from "@/features/sync";
import { ConnectedApps } from "@/features/mcp/consent";
import { canAccess } from "@/lib/roles";
import { ApiKeysPanel, canRevoke, grantableRoles, keyState, listKeys, seesAllKeys } from "@/features/api-keys";
import { AboutPanel } from "@/features/about";
import { GuidePanel } from "@/features/guide";
import { momentText } from "@/lib/dates";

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

/** A moment in words with its time, in the user's time zone and language: "17 Dec 2026, 14:05". */
function formatDateTime(iso: string, timeZone: string, locale: string): string {
  return momentText(iso, locale, timeZone);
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
  const slug = (await params).section;
  // Categories and Analytics accounts moved to the sidebar: old links and bookmarks still land
  if (movedFromSettings[slug]) redirect(localizePath(await getLocale(), movedFromSettings[slug]));
  const section = sectionFromSlug(slug);
  if (!section) notFound();
  const access = settingsSections.find((s) => s.key === section)?.access ?? "developer";
  const [messages, user, device, locale] = await Promise.all([getMessages(), requireAccess(access), getDevice(), getLocale()]);
  const t = messages.settings;
  const { title, description } = heading(t, section);

  return (
    <div className="flex max-w-2xl flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      {/* a phone has no sidebar: back to the More page, where every setting is listed */}
      {device === "phone" && (
        <BackLink href={localizePath(locale, "/more")} label={messages.nav.tabs.more} className="-mb-3" />
      )}
      <header>
        <TitleWithTip title={title} tip={description} aboutLabel={messages.common.aboutTip.replace("{title}", title)} className="font-heading text-xl font-semibold" />
      </header>
      <SectionBody section={section} user={user} messages={messages} locale={locale} />
    </div>
  );
}


async function SectionBody({
  section,
  user,
  messages,
  locale,
}: {
  section: SettingsSection;
  user: CurrentUser;
  messages: Messages;
  locale: Locale;
}) {
  const t = messages.settings;
  const errors = messages.errors;

  switch (section) {
    case "theme":
      return <ThemePicker t={t.theme} />;
    case "profile":
    case "alerts": {
      const own = await findUserSettings(user.id);
      if (!own) throw new Error("signed-in user has no row");
      return section === "profile" ? (
        <>
          <ProfileForm values={own} timeZones={Intl.supportedValuesOf("timeZone")} t={t} errors={errors} search={messages.common.listSearch} />
          <section aria-labelledby="install-app" className="flex flex-col gap-2 border-t pt-6">
            <TitleWithTip as="h2" id="install-app" title={t.install.title} tip={t.install.description} aboutLabel={messages.common.aboutTip.replace("{title}", t.install.title)} className="text-sm font-medium" />
            <InstallGuideButton t={t.install} />
          </section>
          <section aria-labelledby="device-layout" className="flex flex-col gap-2 border-t pt-6">
            <TitleWithTip as="h2" id="device-layout" title={t.device.title} tip={t.device.description} aboutLabel={messages.common.aboutTip.replace("{title}", t.device.title)} className="text-sm font-medium" />
            <DeviceChoice value={await getDevicePreference()} t={t.device} />
          </section>
        </>
      ) : (
        <>
          <PushToggle publicKey={pushPublicKey()} t={t.alerts.push} />
          <AlertsForm values={own} t={t} errors={errors} />
        </>
      );
    }
    case "security": {
      const views = await sessionViews([user.id], { locale: await getLocale(), timezone: user.timezone });
      return (
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-4 border-b pb-6">
            <SessionList sessions={views.get(user.id) ?? []} revoke={revokeOwnSession} t={t.security.sessions} />
            <SignOutOthers t={t} errors={errors} />
          </section>
          <SecurityForm t={t} errors={errors} toggle={messages.common} />
        </div>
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
          {/* the sync status first: it is what the page is checked for (docs/23-REDESIGN.md stage 6) */}
          {(sheets.spreadsheetId || sheets.shards.length > 0) && (
            <SyncPanel status={sync} locale={intlLocales[await getLocale()]} t={t.sync} errors={errors} aboutTip={messages.common.aboutTip} />
          )}
          <SheetsForm values={sheets} serviceAccount={serviceAccountEmail()} t={t} errors={errors} />
          <div className="flex flex-col gap-2 border-t pt-4">
            <a href="/api/export/data" download className={buttonVariants({ variant: "outline", className: "self-start" })}>
              <DownloadIcon /> {t.data.download}
            </a>
            <p className="text-xs text-muted-foreground">{t.data.downloadHint}</p>
          </div>
        </div>
      );
    }
    case "emailSender": {
      const [app, own] = await Promise.all([readAppSettings(["email_enabled", "email_sender_address", "email_sender_name"]), findUserById(user.id)]);
      return (
        <div className="flex flex-col gap-6">
          <EmailSenderForm
            values={{ enabled: app.email_enabled, address: app.email_sender_address, name: app.email_sender_name }}
            t={t}
            errors={errors}
          />
          <TestEmailForm defaultTo={own?.email ?? ""} t={t.developer.testMail} aboutTip={messages.common.aboutTip} />
        </div>
      );
    }
    case "members": {
      const members = await listMembers();
      const views = await sessionViews(members.map((m) => m.id), { locale: await getLocale(), timezone: user.timezone });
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
            lastLogin: m.lastLoginAt ? formatDateTime(m.lastLoginAt, user.timezone, intlLocales[locale]) : null,
            unlockRequested: m.unlockRequested,
            sessions: views.get(m.id) ?? [],
          }))}
          text={{ t: messages.members, common: messages.common, roles: messages.roles, people: messages.people, errors, sessions: t.security.sessions }}
        />
      );
    }
    case "apiKeys": {
      // your own keys; an Admin or Developer sees every key, to revoke one that leaked
      const keys = await listKeys(seesAllKeys(user.role) ? undefined : user.id);
      const grantable = grantableRoles(user.role);
      const now = new Date();
      const day = (date: Date) => new Intl.DateTimeFormat(intlLocales[locale], { day: "numeric", month: "short", year: "numeric", timeZone: user.timezone }).format(date);
      return (
        <div className="flex flex-col gap-6">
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
            lastUsed: key.lastUsedAt ? formatDateTime(key.lastUsedAt.toISOString(), user.timezone, intlLocales[locale]) : null,
            expires: key.expiresAt ? formatDateTime(key.expiresAt.toISOString(), user.timezone, intlLocales[locale]) : null,
            mine: key.createdBy === user.id,
            revocable: canRevoke(user, key),
          }))}
          text={{ t: messages.apiKeys, common: messages.common, roles: messages.roles, errors }}
        />
        <ConnectedApps formatTime={(iso) => formatDateTime(iso, user.timezone, intlLocales[locale])} userId={user.id} all={canAccess(user.role, "developer")} />
        </div>
      );
    }
    case "guide":
      return <GuidePanel messages={messages} locale={await getLocale()} />;
    case "about":
      return <AboutPanel t={messages.about} appName={messages.app.name} locale={intlLocales[await getLocale()]} aboutTip={messages.common.aboutTip} />;
    case "developer": {
      const [runs, logs, own, queues, changes] = await Promise.all([latestJobRuns(), latestLogs(), findUserById(user.id), readQueues(), readChanges()]);
      return (
        <PageTabs
          label={t.developer.title}
          tabs={[
            { key: "diagnostics", label: t.developer.tabs.diagnostics, content: (
              <>
          <DeveloperPanel
            debugMode={own?.debugMode ?? false}
            logs={logs.map((log) => ({
              id: log.id,
              time: formatDateTime(log.createdAt, user.timezone, intlLocales[locale]),
              context: log.context,
              message: log.message,
              level: log.level,
            }))}
            t={t.developer}
            common={messages.common}
            errors={errors}
          />
          <QueueMonitor
            queues={queues}
            t={t.developer.queues}
            aboutTip={messages.common.aboutTip}
            time={(at) => formatDateTime(at.toISOString(), user.timezone, intlLocales[locale])}
          />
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
                        <span className="tabular-nums">{formatDateTime(run.startedAt, user.timezone, intlLocales[locale])}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">{t.data.never}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
              </>
            ) },
            { key: "tests", label: t.developer.tabs.tests, content: (
              <>
                <TestPush t={t.developer.testPush} aboutTip={messages.common.aboutTip} />
                <AiCheckForm t={t.developer.testAi} aboutTip={messages.common.aboutTip} />
              </>
            ) },
            { key: "history", label: t.developer.tabs.history, content: (
              <ChangeHistory changes={changes} t={t.developer.history} aboutTip={messages.common.aboutTip} time={(at) => formatDateTime(at.toISOString(), user.timezone, intlLocales[locale])} />
            ) },
          ]}
        />
      );
    }
  }
}
