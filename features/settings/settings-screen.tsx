import type { Metadata } from "next";
import { DownloadIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { readAppSettings } from "@/lib/app-settings";
import { serverEnv } from "@/lib/env";
import { getMessages } from "@/lib/i18n/dictionaries";
import { requireSession } from "@/features/auth";
import { findUserSettings } from "@/features/users";
import { AlertsForm } from "./alerts-form";
import { EmailSenderForm } from "./email-sender-form";
import { SettingsSection } from "./form-parts";
import { jobs, latestJobRuns } from "./job-run.model";
import { ProfileForm } from "./profile-form";
import { SecurityForm } from "./security-form";
import { SheetsForm } from "./sheets-form";

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getMessages();
  return { title: settings.title };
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

// Settings (F9, docs/02-DESIGN.md §3.4): your account for everyone, household sections for Admin.
export async function SettingsScreen() {
  const [messages, user] = await Promise.all([getMessages(), requireSession()]);
  const t = messages.settings;
  const isAdmin = user.role === "ADMIN";

  const [own, app, runs] = await Promise.all([
    findUserSettings(user.id),
    isAdmin
      ? readAppSettings(["sheets", "email_enabled", "email_sender_address", "email_sender_name"])
      : null,
    isAdmin ? latestJobRuns() : null,
  ]);
  if (!own) throw new Error("signed-in user has no row");

  return (
    <div className="flex flex-col p-4 md:p-6">
      <header className="flex flex-col gap-1 pb-2">
        <h1 className="font-heading text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.description}</p>
      </header>

      <h2 className="sr-only">{t.personal}</h2>
      <SettingsSection title={t.profile.title} description={t.profile.description}>
        <ProfileForm
          values={own}
          timeZones={Intl.supportedValuesOf("timeZone")}
          t={t}
          errors={messages.errors}
        />
      </SettingsSection>
      <SettingsSection title={t.alerts.title} description={t.alerts.description}>
        <AlertsForm values={own} t={t} errors={messages.errors} />
      </SettingsSection>
      <SettingsSection title={t.security.title} description={t.security.description}>
        <SecurityForm t={t} errors={messages.errors} />
      </SettingsSection>

      {app && runs && (
        <>
          <h2 className="pt-6 pb-2 text-xs font-medium tracking-normal text-muted-foreground uppercase">
            {t.household}
          </h2>
          <SettingsSection title={t.sheets.title} description={t.sheets.description}>
            {!app.sheets.spreadsheetId && app.sheets.shards.length === 0 && (
              <p role="status" className="mb-4 rounded-lg border border-destructive/40 px-3 py-2 text-sm">
                {t.sheets.notSet}
              </p>
            )}
            <SheetsForm
              values={app.sheets}
              serviceAccount={serviceAccountEmail()}
              t={t}
              errors={messages.errors}
            />
          </SettingsSection>
          <SettingsSection title={t.email.title} description={t.email.description}>
            <EmailSenderForm
              values={{
                enabled: app.email_enabled,
                address: app.email_sender_address,
                name: app.email_sender_name,
              }}
              t={t}
              errors={messages.errors}
            />
          </SettingsSection>
          <SettingsSection title={t.data.title} description={t.data.description}>
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <a href="/api/export/data" download className={buttonVariants({ variant: "outline", className: "self-start" })}>
                  <DownloadIcon /> {t.data.download}
                </a>
                <p className="text-xs text-muted-foreground">{t.data.downloadHint}</p>
              </div>
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">{t.data.jobs}</h3>
                <ul className="flex flex-col divide-y rounded-lg border">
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
              </div>
            </div>
          </SettingsSection>
        </>
      )}
    </div>
  );
}
