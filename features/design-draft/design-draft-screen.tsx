import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { getLocale, getMessages } from "@/lib/i18n/dictionaries";
import { localizePath } from "@/lib/i18n/config";
import { HOME_PATH, requireDeveloper } from "@/features/auth";
import DraftApp from "@/design/figma-draft/src/App";

export async function generateMetadata(): Promise<Metadata> {
  const { designDraft } = await getMessages();
  return { title: designDraft.title };
}

// The owner's Figma Make draft (DESIGN.md §0), run as a client component. It sits outside
// the (app) shell, so the session is checked here: Admins only (Q97), others go to the dashboard.
async function SignedInDraft() {
  await requireDeveloper();
  return <DraftApp />;
}

export async function DesignDraftScreen() {
  const { designDraft } = await getMessages();
  return (
    <div className="flex h-svh flex-col">
      <div className="flex h-9 shrink-0 items-center gap-3 border-b bg-sidebar px-3 text-xs">
        <Link
          href={localizePath(await getLocale(), HOME_PATH)}
          className="flex items-center gap-1.5 font-medium text-sidebar-foreground underline-offset-4 hover:underline"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden />
          {designDraft.back}
        </Link>
        <span className="text-muted-foreground">{designDraft.description}</span>
      </div>
      <div className="min-h-0 flex-1">
        <Suspense>
          <SignedInDraft />
        </Suspense>
      </div>
    </div>
  );
}
