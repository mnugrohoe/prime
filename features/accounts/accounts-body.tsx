import { AccountCards, AccountRows, AccountTable, ByType } from "./accounts-parts";
import { AccountsView } from "./accounts-view";
import type { AccountsData } from "./accounts.data";

/**
 * The active accounts by type, as cards or a list, then the inactive ones. A computer shows a table
 * instead of the list, and opens on it (owner, 2026-12-08); a phone keeps the list, which fits its width.
 */
export function AccountsBody({ data, table = false }: { data: AccountsData; table?: boolean }) {
  const { messages, locale, format } = data;
  const cards = (
    <ByType
      accounts={data.active}
      messages={messages}
      format={format}
      render={(ofType) => <AccountCards accounts={ofType} locale={locale} format={format} messages={messages} />}
    />
  );
  const list = table ? (
    <AccountTable accounts={data.active} locale={locale} format={format} messages={messages} />
  ) : (
    <ByType
      accounts={data.active}
      messages={messages}
      format={format}
      render={(ofType) => <AccountRows accounts={ofType} locale={locale} format={format} messages={messages} />}
    />
  );
  return (
    <>
      <AccountsView
        text={{ ...messages.accounts.view, list: table ? messages.accounts.view.table : messages.accounts.view.list }}
        cards={cards}
        list={list}
        initial={table ? "list" : "cards"}
      />
      {data.inactive.length > 0 && (
        <section aria-labelledby="accounts-inactive" className="flex flex-col gap-2">
          <h2 id="accounts-inactive" className="text-sm font-medium text-muted-foreground">
            {messages.common.inactive}
          </h2>
          {table ? (
            <AccountTable accounts={data.inactive} locale={locale} format={format} messages={messages} byType={false} />
          ) : (
            <AccountRows accounts={data.inactive} locale={locale} format={format} messages={messages} />
          )}
        </section>
      )}
    </>
  );
}
