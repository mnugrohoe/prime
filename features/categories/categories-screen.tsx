import type { Metadata } from "next";
import { requireSession } from "@/features/auth";
import { getLedger } from "@/features/transactions";
import { getMessages } from "@/lib/i18n/dictionaries";
import { CategoriesPanel } from "./categories-panel";
import { listCategories } from "./category.queries";

// Categories (R1.3, docs/02-DESIGN.md §3.9): its own page in the sidebar's Finance group (owner,
// 2026-12-08; it was a Settings section). The panel draws the title with Add beside it.

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getMessages();
  return { title: settings.categories.title };
}

export async function CategoriesScreen() {
  await requireSession();
  const [messages, categories, ledger] = await Promise.all([getMessages(), listCategories(), getLedger()]);
  return (
    // a table on a computer: it takes the page's full width (owner 2026-12-08, audit 011)
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <CategoriesPanel
        categories={categories}
        usage={ledger.categoryUse}
        heading={messages.settings.categories}
        text={{ views: messages.common.views, t: messages.categories, common: messages.common, types: messages.transactionTypes, modes: messages.transactions.modes, errors: messages.errors }}
      />
    </div>
  );
}
