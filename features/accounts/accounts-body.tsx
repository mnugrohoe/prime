import { AccountCards, AccountRows, AccountTable, ByType } from "./accounts-parts";
import { AccountsView } from "./accounts-view";
import { splitEmpty } from "./account.rules";
import type { AccountsData } from "./accounts.data";

/**
 * The active accounts by type, as cards or a list, then the inactive ones. A computer shows a table
 * instead of the list (owner, 2026-12-08); a phone keeps the list, which fits its width. Both open on
 * the list: a card per account made a phone scroll 15 bank cards (redesign stage 4). Active accounts at
 * exactly zero wait behind "{count} empty" under the list.
 */
export function AccountsBody({ data, table = false }: { data: AccountsData; table?: boolean }) {
  const { messages, locale, format, today } = data;
  const { withMoney, empty } = splitEmpty(data.active);
  const cards = (
    <ByType
      accounts={withMoney}
      messages={messages}
      format={format}
      render={(ofType) => <AccountCards accounts={ofType} locale={locale} today={today} format={format} messages={messages} />}
    />
  );
  const list = table ? (
    <AccountTable accounts={withMoney} locale={locale} today={today} format={format} messages={messages} />
  ) : (
    <ByType
      accounts={withMoney}
      messages={messages}
      format={format}
      render={(ofType) => <AccountRows accounts={ofType} locale={locale} today={today} format={format} messages={messages} />}
    />
  );
  return (
    <>
      <AccountsView
        text={messages.common.views}
        cards={cards}
        list={list}
        initial="list"
      />
      {empty.length > 0 && (
        <details className="group flex flex-col gap-2">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-muted-foreground">
            {messages.accounts.emptyCount.replace("{count}", String(empty.length))}
          </summary>
          {table ? (
            <AccountTable accounts={empty} locale={locale} today={today} format={format} messages={messages} byType={false} />
          ) : (
            <AccountRows accounts={empty} locale={locale} today={today} format={format} messages={messages} />
          )}
        </details>
      )}
      {data.inactive.length > 0 && (
        <section aria-labelledby="accounts-inactive" className="flex flex-col gap-2">
          <h2 id="accounts-inactive" className="text-sm font-medium text-muted-foreground">
            {messages.common.inactive}
          </h2>
          {table ? (
            <AccountTable accounts={data.inactive} locale={locale} today={today} format={format} messages={messages} byType={false} />
          ) : (
            <AccountRows accounts={data.inactive} locale={locale} today={today} format={format} messages={messages} />
          )}
        </section>
      )}
    </>
  );
}
