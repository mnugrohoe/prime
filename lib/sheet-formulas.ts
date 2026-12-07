import "server-only";

// Formula columns of each Sheets Table (docs/04-DATABASE.md §2), in one place.
// Spread a module's entry into its model schema: gsheet-orm writes these formulas into every row the
// app adds, and the same formulas sit in row 2 of each Table for rows typed in Sheets.
//
// {column} is that column's cell in the same row. Separators follow the spreadsheet locale (in_ID: ";").
// Every formula is blank while the row has no app_id, so an empty or cleared row looks empty.
//
// Links (Q101, owner 2026-12-06): people pick a **name** from a dropdown (`category`, `account`, ...), and
// the `<target>_app_id` column next to the end of the row is a formula that looks the id up from that
// name. The app writes names and reads the ids; the other formula columns stay visual aids (Q44 b).

/** `=IF(app_id="";"";body)`: `body` is written without its leading "=". */
const guarded = (body: string) => `=IF({app_id}="";"";${body})`;

/** `field` of the row in `table` whose name is in column `name`. */
const byName = (name: string, table: string, field: string) => `XLOOKUP({${name}};${table}[name];${table}[${field}];"")`;

/** Text lookup of `field` in `table` by the `app_id` in column `link`. */
const byId = (link: string, table: string, field: string) => `XLOOKUP({${link}};${table}[app_id];${table}[${field}];"")`;

/** 1 for INCOME, TRANSFER_IN, OFFICE_INCOME; -1 for the other types (docs/04-DATABASE.md §2). */
const SIGN = '(2*OR({type}="INCOME";{type}="TRANSFER_IN";{type}="OFFICE_INCOME")-1)';

/** Amount in IDR at the current rate. `IDR` is 1, other currencies come from `exchange_rate`. */
const toIdr = (amount: string) =>
  `IF({curr}="IDR";1;XLOOKUP({curr};exchange_rate[code];exchange_rate[rate]))*${amount}`;

const text = (body: string) => ({ type: "string", formula: guarded(body) }) as const;
const number = (body: string) => ({ type: "number", formula: guarded(body) }) as const;
const boolean = (body: string) => ({ type: "boolean", formula: guarded(body) }) as const;

/** The `app_id` of the `table` row named in column `name`; blank when no name is picked. */
const idFromName = (name: string, table: string) => text(`IF({${name}}="";"";${byName(name, table, "app_id")})`);

/** A column people fill by picking a name of `table` (gsheet-orm `dropdownFrom`). */
export const nameOf = (table: string, required = false) =>
  ({ type: "string", dropdownFrom: { table, column: "name" }, ...(required ? { required: true } : {}) }) as const;

const transactionReadableId = text(byId("transaction_app_id", "transaction", "readable_id"));

export const sheetFormulas = {
  transaction: {
    readable_id: text('TEXT({date};"yymmdd")&TEXT(ROW();"0000")'),
    type: text(byName("category", "category", "type")),
    curr: text(byName("account", "account", "curr")),
    amount_idr: number(`IFERROR(${SIGN}*${toIdr("{amount}")};"")`),
    category_app_id: idFromName("category", "category"),
    account_app_id: idFromName("account", "account"),
    recurring_app_id: idFromName("recurring", "recurring"),
    debt_app_id: idFromName("debt", "debt"),
    analytics_account_app_id: idFromName("analytics_account", "analytics_account"),
  },
  account: {
    balance: number(
      'SUMPRODUCT((transaction[account_app_id]={app_id})*N(+transaction[amount])*' +
        '(2*((transaction[type]="INCOME")+(transaction[type]="TRANSFER_IN")+(transaction[type]="OFFICE_INCOME"))-1))',
    ),
    balance_idr: number(`IFERROR(${toIdr("{balance}")};"")`),
    // spending makes a card balance negative, so the limit left is limit + balance
    remaining: number('IF({type}="CREDIT_CARD";{credit_limit}+{balance};IF({type}="SAVINGS";{target}-{balance};""))'),
  },
  category: {
    parent_app_id: idFromName("parent", "category"),
  },
  category_keyword: {
    category_app_id: idFromName("category", "category"),
  },
  budget: {
    category_app_id: idFromName("category", "category"),
  },
  debt: {
    payment: number(
      'SUMIFS(transaction[amount];transaction[debt_app_id];{app_id};transaction[app_id];"<>"&{initial_transaction_app_id})',
    ),
    remaining: number("{amount}-{payment}"),
    active: boolean("{remaining}>0"),
    initial_transaction_readable_id: text(byId("initial_transaction_app_id", "transaction", "readable_id")),
    account_app_id: idFromName("account", "account"),
  },
  analytics_account: {
    total: number("SUMIFS(transaction[amount_idr];transaction[analytics_account_app_id];{app_id})"),
  },
  recurring: {
    active: boolean('OR({end_date}="";{end_date}>=TODAY())'),
    category_app_id: idFromName("category", "category"),
    account_app_id: idFromName("account", "account"),
    debt_app_id: idFromName("debt", "debt"),
  },
  asset: { transaction_readable_id: transactionReadableId },
  maintenance_log: { transaction_readable_id: transactionReadableId },
  fuel_log: { transaction_readable_id: transactionReadableId },
} as const;

/**
 * Where each name is used: renaming a row of the key table rewrites the name in these columns
 * (`renameLinked` in lib/links.ts), so the id formulas keep finding it.
 */
export const nameLinks: Record<string, { table: string; column: string }[]> = {
  category: [
    { table: "transaction", column: "category" },
    { table: "category_keyword", column: "category" },
    { table: "budget", column: "category" },
    { table: "recurring", column: "category" },
    { table: "category", column: "parent" },
  ],
  account: [
    { table: "transaction", column: "account" },
    { table: "recurring", column: "account" },
    { table: "debt", column: "account" },
  ],
  analytics_account: [{ table: "transaction", column: "analytics_account" }],
  recurring: [{ table: "transaction", column: "recurring" }],
  debt: [
    { table: "transaction", column: "debt" },
    { table: "recurring", column: "debt" },
  ],
};
