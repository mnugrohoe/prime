import "server-only";
import { isTransfer } from "@/lib/domain";
import { messagesFor } from "@/lib/i18n/dictionaries";
import { listAccounts } from "@/features/accounts";
import type { CurrentUser } from "@/features/auth";
import { listCategories } from "@/features/categories";
import { buildTemplate } from "./transaction-import.xlsx";

/** The import template for this person, in their language, with today's accounts and categories. Never cached. */
export async function importTemplateResponse(user: CurrentUser): Promise<Response> {
  try {
    const [messages, accounts, categories] = await Promise.all([messagesFor(user.locale), listAccounts(), listCategories()]);
    const types = messages.transactionTypes;
    const file = await buildTemplate(messages.transactions.import.template, {
      people: messages.people,
      accounts: accounts.filter((a) => a.active).map((a) => a.name),
      categories: categories
        .filter((c) => c.active && !isTransfer(c.type))
        .map((c) => ({ name: c.name, type: types[c.type] })),
    });
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="prime-import-template.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(`[import] template failed: ${error instanceof Error ? error.message : String(error)}`);
    return new Response(null, { status: 500 });
  }
}
