import { AccountCards, AccountRows, ByType } from "./accounts-parts";
import { AccountsView } from "./accounts-view";
import type { AccountsData } from "./accounts.data";

/** The active accounts by type, as cards or a list, then the inactive ones: the same on both devices. */
export function AccountsBody({ data }: { data: AccountsData }) {
  const { messages, locale, format } = data;
  const cards = (
    <ByType
      accounts={data.active}
      messages={messages}
      format={format}
      render={(ofType) => <AccountCards accounts={ofType} locale={locale} format={format} messages={messages} />}
    />
  );
  const list = (
    <ByType
      accounts={data.active}
      messages={messages}
      format={format}
      render={(ofType) => <AccountRows accounts={ofType} locale={locale} format={format} messages={messages} />}
    />
  );
  return (
    <>
      <AccountsView text={messages.accounts.view} cards={cards} list={list} />
      {data.inactive.length > 0 && (
        <section aria-labelledby="accounts-inactive" className="flex flex-col gap-2">
          <h2 id="accounts-inactive" className="text-sm font-medium text-muted-foreground">
            {messages.common.inactive}
          </h2>
          <AccountRows accounts={data.inactive} locale={locale} format={format} messages={messages} />
        </section>
      )}
    </>
  );
}
