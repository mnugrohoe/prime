import { TitleWithTip } from "@/components/info-tip";
import { Fragment } from "react";
import { ChevronRightIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Messages } from "@/lib/i18n/messages";
import type { FeatureCategory } from "@/lib/feature-manifest";
import { featureManifests } from "@/features/manifests";
import { buildCommit, loadChangelog } from "./about.queries";
import type { Release } from "./changelog.rules";

// About (Settings, owner 2026-12-08, after Odoo's Settings > About): the version this deployment runs,
// what changed in each version that reached master (CHANGELOG.md), and every feature from its manifest
// with what it needs. The change log and the features' names and summaries are written in English, like
// the docs; the page around them is translated.

type AboutText = Messages["about"];

const categories: FeatureCategory[] = ["overview", "finance", "settings", "platform", "experimental"];

/** 8 Dec 2026 in the user's language. */
function day(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

export async function AboutPanel({ t, appName, locale, aboutTip }: { t: AboutText; appName: string; locale: string; aboutTip: string }) {
  const releases = await loadChangelog();
  const [latest, ...earlier] = releases ?? [];
  const commit = buildCommit();
  const names = new Map(featureManifests.map((m) => [m.key, m.name]));

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="about-app" className="flex flex-col gap-1 rounded-xl border p-4">
        {/* the version is the card's one number; the app's name is its label (DESIGN.md §4, audit 009 #6) */}
        <h2 id="about-app" className="text-sm text-muted-foreground">
          {appName}
        </h2>
        {latest && (
          <>
            <p className="font-heading text-xl font-semibold tabular-nums">{t.version.replace("{version}", latest.version)}</p>
            <p className="text-sm text-muted-foreground">{t.released.replace("{date}", day(latest.date, locale))}</p>
          </>
        )}
        {commit && <p className="font-mono text-xs text-muted-foreground">{t.build.replace("{commit}", commit)}</p>}
      </section>

      <section aria-labelledby="about-changes" className="flex flex-col gap-3">
        <h2 id="about-changes" className="font-heading text-base font-semibold">
          {t.whatsNew}
        </h2>
        {!latest ? (
          <p className="text-sm text-muted-foreground">{t.noChangelog}</p>
        ) : (
          <>
            <ReleaseNotes release={latest} />
            {earlier.length > 0 && (
              <div className="flex flex-col gap-1 border-t pt-3">
                <h3 className="text-xs text-muted-foreground">{t.earlier}</h3>
                {earlier.map((release) => (
                  <details key={release.version} className="group rounded-md">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                      <ChevronRightIcon aria-hidden className="size-4 text-muted-foreground transition-transform group-open:rotate-90" />
                      <span className="font-medium tabular-nums">{release.version}</span>
                      <span className="text-muted-foreground">{day(release.date, locale)}</span>
                    </summary>
                    <div className="pb-3 pl-6">
                      <ReleaseNotes release={release} />
                    </div>
                  </details>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="about-beta" className="flex flex-col gap-1 rounded-xl border p-4">
        <h2 id="about-beta" className="text-sm font-medium">
          {t.betaTitle}
        </h2>
        <p className="text-xs text-muted-foreground">{t.betaNote}</p>
      </section>

      <section aria-labelledby="about-features" className="flex flex-col gap-3 border-t pt-6">
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon aria-hidden className="size-4 text-muted-foreground transition-transform group-open:rotate-90" />
            <span className="font-heading text-base font-semibold">{t.features}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{featureManifests.length}</span>
          </summary>
          <div className="flex flex-col gap-3 pt-2">
            <TitleWithTip as="h2" id="about-features" title={t.features} tip={t.featuresHint} aboutLabel={aboutTip.replace("{title}", t.features)} className="font-heading text-base font-semibold" />
        {categories.map((category) => {
          const items = featureManifests.filter((m) => m.category === category);
          if (items.length === 0) return null;
          return (
            <Fragment key={category}>
              <h3 className="pt-2 text-sm font-medium">{t.categories[category]}</h3>
              <ul className="flex flex-col divide-y rounded-xl border">
                {items.map((m) => (
                  <li key={m.key} className="flex flex-col gap-1 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{m.name}</span>
                      <Badge variant={m.status === "stable" ? "outline" : "secondary"}>{t.status[m.status]}</Badge>
                      <span className="ml-auto text-xs text-muted-foreground tabular-nums">{t.since.replace("{version}", m.since)}</span>
                    </div>
                    <p className="max-w-prose text-sm text-muted-foreground">{m.summary}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.depends.length === 0 ? t.needsNothing : `${t.needs}: ${m.depends.map((key) => names.get(key) ?? key).join(", ")}`}
                    </p>
                  </li>
                ))}
              </ul>
            </Fragment>
          );
        })}
          </div>
        </details>
      </section>
    </div>
  );
}

function ReleaseNotes({ release }: { release: Release }) {
  return (
    <div className="flex flex-col gap-3">
      {release.sections.map((section) => (
        <div key={section.kind} className="flex flex-col gap-1">
          <h3 className="text-xs font-medium text-muted-foreground">{section.kind}</h3>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
