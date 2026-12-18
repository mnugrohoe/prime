import { TitleWithTip } from "@/components/info-tip";
import type { Metadata } from "next";
import { CheckIcon, ChevronDownIcon, CircleDashedIcon, CircleIcon } from "lucide-react";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { intlLocales } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { requireDeveloper } from "@/features/auth";
import { dayText, parseDay } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { EmptyState } from "@/components/states";
import { Timeline, TimelineItem } from "@/components/reui/timeline";
import { ClampText } from "./clamp-text";
import { loadPlan } from "./progress.queries";
import { inlineParts, type PlanRelease, type PlanStep, type StepStatus } from "./progress.rules";

// Project progress (owner request 2026-12-05): what is done, being built and next, read from
// docs/08-IMPLEMENTATION.md on every visit, so the page and the plan never disagree. Developers only.

type Text = Messages["progress"];

export async function generateMetadata(): Promise<Metadata> {
  const { progress } = await getMessages();
  return { title: progress.title };
}

/** The plan's own words, with its `code`, **bold** and ~~struck~~ kept. */
function PlanText({ source }: { source: string }) {
  return (
    <>
      {inlineParts(source).map((part, i) =>
        part.kind === "code" ? (
          <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
            {part.text}
          </code>
        ) : part.kind === "strong" ? (
          <strong key={i} className="font-semibold">
            {part.text}
          </strong>
        ) : part.kind === "struck" ? (
          <s key={i} className="text-muted-foreground">
            {part.text}
          </s>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

const statusIcons: Record<StepStatus, React.ReactNode> = {
  done: <CheckIcon data-icon="inline-start" aria-hidden />,
  started: <CircleDashedIcon data-icon="inline-start" aria-hidden />,
  todo: <CircleIcon data-icon="inline-start" aria-hidden />,
};

function StatusBadge({ status, t }: { status: StepStatus; t: Text }) {
  return (
    <Badge variant={status === "started" ? "secondary" : "outline"}>
      {statusIcons[status]}
      {t.status[status]}
    </Badge>
  );
}

function StepRow({ step, t }: { step: PlanStep; t: Text }) {
  return (
    <TimelineItem status={step.status}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-heading font-semibold tabular-nums">{step.id}</span>
        <StatusBadge status={step.status} t={t} />
        {step.who && (
          <span className="text-xs text-muted-foreground">
            {t.whoLabel}: {t.who[step.who]}
          </span>
        )}
      </div>
      <ClampText more={t.showMore} less={t.showLess} className={step.status === "done" ? "text-muted-foreground" : undefined}>
        <PlanText source={step.what} />
      </ClampText>
    </TimelineItem>
  );
}

/** Done in teal, started in a lighter teal, the rest the track; the words carry the same numbers. */
function ReleaseMeter({ release, label }: { release: PlanRelease; label: string }) {
  const total = release.steps.length;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={release.done}
      aria-valuetext={label}
      className="flex h-2 overflow-hidden rounded-full bg-muted"
    >
      <div className="h-full bg-primary" style={{ width: `${(release.done / total) * 100}%` }} />
      <div className="h-full bg-primary/35" style={{ width: `${(release.started / total) * 100}%` }} />
    </div>
  );
}

function ReleaseCard({ release, current, t }: { release: PlanRelease; current: boolean; t: Text }) {
  const total = release.steps.length;
  const complete = release.done === total;
  const counts = t.releaseCount.replace("{done}", String(release.done)).replace("{total}", String(total));
  const started = release.started ? t.startedCount.replace("{count}", String(release.started)) : null;
  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="font-heading text-base">{release.name}</CardTitle>
          {current && <Badge>{t.now}</Badge>}
          {complete && <StatusBadge status="done" t={t} />}
        </div>
        {release.doneWhen && (
          <CardDescription>
            <span className="font-medium text-foreground">{t.doneWhen}:</span> <PlanText source={release.doneWhen} />
          </CardDescription>
        )}
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs">
            <span className="font-medium tabular-nums">
              {counts}
              {started && <span className="text-muted-foreground">, {started}</span>}
            </span>
            {release.estimate && (
              <span className="text-muted-foreground">
                {t.estimate}: {release.estimate}
              </span>
            )}
          </div>
          <ReleaseMeter release={release} label={started ? `${counts}, ${started}` : counts} />
        </div>
      </CardHeader>
      <CardContent>
        <Collapsible defaultOpen={current}>
          <CollapsibleTrigger
            render={<Button variant="outline" size="sm" className="group/steps" />}
          >
            <ChevronDownIcon data-icon="inline-start" className="transition-transform group-data-panel-open/steps:rotate-180" aria-hidden />
            <span className="group-data-panel-open/steps:hidden">{t.showSteps.replace("{count}", String(total))}</span>
            <span className="hidden group-data-panel-open/steps:inline">{t.hideSteps}</span>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <Timeline className="mt-4">
              {release.steps.map((step) => (
                <StepRow key={step.id} step={step} t={t} />
              ))}
            </Timeline>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}

function NextList({ title, items, t }: { title: string; items: string[]; t: Text }) {
  return (
    <section className="flex flex-col gap-2" aria-labelledby={`next-${title}`}>
      <h3 id={`next-${title}`} className="text-sm font-semibold">
        {title}
      </h3>
      {items.length ? (
        <ol className="flex list-decimal flex-col gap-3 pl-5 marker:text-muted-foreground">
          {items.map((item, i) => (
            <li key={i} className="pl-1">
              <ClampText more={t.showMore} less={t.showLess}>
                <PlanText source={item} />
              </ClampText>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">{t.nothing}</p>
      )}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="font-heading text-xl font-semibold tabular-nums">{value}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </CardContent>
    </Card>
  );
}

export async function ProgressScreen() {
  const [messages, locale, plan] = await Promise.all([getMessages(), getLocale(), loadPlan(), requireDeveloper()]);
  const t = messages.progress;
  const updated = plan?.updated ? parseDay(plan.updated) : null;

  const header = (
    <header className="flex flex-col gap-1">
      <TitleWithTip title={t.title} tip={t.description} aboutLabel={messages.common.aboutTip.replace("{title}", t.title)} className="font-heading text-xl font-semibold" />
      {updated && <p className="text-xs text-muted-foreground">{t.updated.replace("{date}", dayText(updated, intlLocales[locale]))}</p>}
    </header>
  );

  if (!plan) {
    return (
      <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
        {header}
        <EmptyState icon={<CircleDashedIcon />} caption={t.missing} />
      </div>
    );
  }

  const steps = plan.releases.flatMap((r) => r.steps);
  const done = steps.filter((s) => s.status === "done").length;
  const started = steps.filter((s) => s.status === "started").length;
  const current = plan.releases[plan.current];

  return (
    <div className="mx-auto flex w-full max-w-360 flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      {header}

      <section aria-label={t.overview} className="grid gap-4 sm:grid-cols-3">
        <Stat
          label={t.stepsDone}
          value={t.ofTotal.replace("{done}", String(done)).replace("{total}", String(steps.length))}
          hint={t.stepsDoneHint}
        />
        <Stat label={t.stepsStarted} value={String(started)} hint={t.stepsStartedHint} />
        <Stat label={t.nowBuilding} value={current?.name ?? t.nothing} hint={t.nowBuildingHint} />
      </section>

      <section aria-labelledby="progress-next" className="flex flex-col gap-4">
        <TitleWithTip as="h2" id="progress-next" title={t.nextUp} tip={t.nextUpHint} aboutLabel={messages.common.aboutTip.replace("{title}", t.nextUp)} className="font-heading text-base font-semibold" />
        <Card>
          <CardContent className="grid gap-6 lg:grid-cols-2">
            <NextList title={t.forOwner} items={plan.next.owner} t={t} />
            <NextList title={t.forCoding} items={plan.next.coding} t={t} />
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="progress-releases" className="flex flex-col gap-4">
        <TitleWithTip as="h2" id="progress-releases" title={t.releases} tip={t.releasesHint} aboutLabel={messages.common.aboutTip.replace("{title}", t.releases)} className="font-heading text-base font-semibold" />
        <div className="flex flex-col gap-4">
          {plan.releases.map((release, i) => (
            <ReleaseCard key={release.name} release={release} current={i === plan.current} t={t} />
          ))}
        </div>
      </section>

      {plan.later.length > 0 && (
        <section aria-labelledby="progress-later" className="flex flex-col gap-4">
          <TitleWithTip as="h2" id="progress-later" title={t.later} tip={t.laterHint} aboutLabel={messages.common.aboutTip.replace("{title}", t.later)} className="font-heading text-base font-semibold" />
          <Card>
            <CardContent>
              <ul className="flex list-disc flex-col gap-2 pl-5 text-sm marker:text-muted-foreground">
                {plan.later.map((item, i) => (
                  <li key={i}>
                    <PlanText source={item} />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
