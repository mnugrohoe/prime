// The formula set before Q101 (2026-12-06), when links held ids. Kept for scripts/migrate-legacy.mts,
// which writes that layout; `pnpm sheets:names` then turns it into the name layout of lib/sheet-formulas.ts.

// Formula columns of each Sheets Table (docs/04-DATABASE.md §2), in one place.
// Spread a module's entry into its model schema: gsheet-orm writes these formulas into every row the
// app adds, and the same formulas sit in row 2 of each Table for rows typed in Sheets.
//
// {column} is that column's cell in the same row. Separators follow the spreadsheet locale (in_ID: ";").
// Every formula is blank while the row has no app_id, so an empty or cleared row looks empty.
// The app never reads these values for its own results (Q44 b); they are visual aids in the sheet.

/** `=IF(app_id="";"";body)`: `body` is written without its leading "=". */
const guarded = (body: string) => `=IF({app_id}="";"";${body})`;

/** Text lookup of `field` in `table` by the `app_id` in column `link`. */
const lookup = (link: string, table: string, field: string) =>
  `XLOOKUP({${link}};${table}[app_id];${table}[${field}];"")`;

/** 1 for INCOME, TRANSFER_IN, OFFICE_INCOME; -1 for the other types (docs/04-DATABASE.md §2). */
const SIGN = '(2*OR({type}="INCOME";{type}="TRANSFER_IN";{type}="OFFICE_INCOME")-1)';

/** Amount in IDR at the current rate. `IDR` is 1, other currencies come from `exchange_rate`. */
const toIdr = (amount: string) =>
  `IF({curr}="IDR";1;XLOOKUP({curr};exchange_rate[code];exchange_rate[rate]))*${amount}`;

const text = (body: string) => ({ type: "string", formula: guarded(body) }) as const;
const number = (body: string) => ({ type: "number", formula: guarded(body) }) as const;
const boolean = (body: string) => ({ type: "boolean", formula: guarded(body) }) as const;

const transactionReadableId = text(lookup("transaction_app_id", "transaction", "readable_id"));

export const sheetFormulas = {
  transaction: {
    readable_id: text('TEXT({date};"yymmdd")&TEXT(ROW();"0000")'),
    category_name: text(lookup("category_app_id", "category", "name")),
    type: text(lookup("category_app_id", "category", "type")),
    curr: text(lookup("account_app_id", "account", "curr")),
    amount_idr: number(`IFERROR(${SIGN}*${toIdr("{amount}")};"")`),
    account_name: text(lookup("account_app_id", "account", "name")),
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
  debt: {
    account_name: text(lookup("account_app_id", "account", "name")),
    initial_transaction_readable_id: text(lookup("initial_transaction_app_id", "transaction", "readable_id")),
    payment: number(
      'SUMIFS(transaction[amount];transaction[debt_app_id];{app_id};transaction[app_id];"<>"&{initial_transaction_app_id})',
    ),
    remaining: number("{amount}-{payment}"),
    active: boolean("{remaining}>0"),
  },
  analytics_account: {
    total: number("SUMIFS(transaction[amount_idr];transaction[analytics_account_app_id];{app_id})"),
  },
  recurring: {
    active: boolean('OR({end_date}="";{end_date}>=TODAY())'),
  },
  asset: { transaction_readable_id: transactionReadableId },
  maintenance_log: { transaction_readable_id: transactionReadableId },
  fuel_log: { transaction_readable_id: transactionReadableId },
} as const;
