# Changelog

Every version that reached `master` (production), newest first. A finished release raises the middle number, a push between releases the last (docs/06-AGENTS.md §7). Each version is tagged `v<version>`. The About page in Settings shows this file; the day-to-day decisions behind it are in the change log of docs/01-PRD.md.

Format: `## <version> · <date>`, then `### Added`, `### Changed` or `### Fixed` with one line per change.

## 0.1.28 · 2026-12-19

### Added
- Assistant: an entry is tied to the same bill, debt or label as your earlier entries with the same words, when two or more of them agree and the price is about the same. The reply says so, and "unlink" takes it off. A label written by its whole name is tied too.

### Changed
- Wealth is the sum of your transactions again: open debts are no longer taken off or added, so a home loan no longer pulls it down. Office categories stay out as before. Accounts no longer lists "Owed to you" and "You owe" under the number, and Reports no longer has an Open debts line. Its stored history follows after the next rebuild.

## 0.1.27 · 2026-12-19

### Added
- Calendar: one month of bills, important dates and services due. Pick a day to see what is on it and that day's money in, out and net.
- Reports: cash flow, spending by category against the budget and the month before, accounts, events and wealth, for one month and the year before it, for everyone or one member.
- Export PDF on Reports downloads the tab you are looking at, or every tab in one file.
- Assistant: "pay Parkee" records the recurring bill of that name, with its amount, account and category, and links the entry to it. A bill that varies or is already paid asks the amount first. "Bayar cicilan BTN 3jt" links a debt, and "#renovasi" puts a label on an entry. "Link ke Parkee" and "unlink" change the last entry.
- The Ctrl K search on a computer is now a command palette: Add expense, Add income and Add transfer open the entry form, and it finds transactions, assets and vendors as well as pages.

### Changed
- Assistant: under a reply, one quiet line opens a sheet with what was read and how sure it was, instead of a label and two dropdowns.
- Assistant: the category guess also looks at the amount, and its percentage now matches how often it is right.
- Assistant: an entry is saved without asking for its category only when two or more of your earlier entries with the same words agree; with one, it asks and offers that category first.
- Settings → Data: the sync status comes first, above the spreadsheet fields.
- Reports: on a phone the month chart shows all twelve months, with a value scale instead of the sideways amounts.
- About: What's new comes first, then the beta note; the list of features waits behind one tap.
- Vendors: the phone number is a Call button that starts the call.
- Important dates: cut into Today, This week, Later, Passed and Switched off, counted from your own today.
- To-do: the list is cut into Overdue, Today, This week, Later, No date and Done, counted from your own today.
- A transaction dated after today no longer counts in an account's balance or in Wealth until its day comes. The account shows it as "dated after today" and Transactions marks its day Scheduled.
- Cards, the blocks inside them and the page behind them now each sit one shade apart, and cards have a thin shadow in light mode, so what is inside what is easier to see. Menus, sheets and dialogs float with a soft shadow.
- Wealth now counts open debts: money still owed is taken off and money lent out is added, so borrowing no longer makes the household look richer. Its history on Home and Accounts follows after the next rebuild.
- "Ask AI instead" no longer shows the same answer again when the AI model could not be reached. It says the model did not answer, that today's AI limit is reached, that no model is on, or that the model's reading could not be used.
- The menu is grouped by task: Reports sits with the money pages, and on a phone Categories and Analytics accounts join it, with no heading of a single page. On a computer, Menu opens Settings, since the sidebar lists every page.
- Budget says a category is over once, by the amount over, and keeps budget lines that ended behind one line.
- Accounts shows what Wealth is made of under its number: the money in accounts, what others owe you and what you owe. On a phone the number comes first, the accounts open as a list, and accounts at Rp 0 wait behind one line.
- Transactions opens on today: days dated after today wait folded at the top, each with its count and total, and open with a tap.
- When adding a transaction, the amount is now a large field with Rp in front of it.
- Reconcile calls the book balance "Balance in Prime" and says what to type to see the difference.
- Debts lists what each credit card owes and when to pay it, says how much of each debt is paid back, shows an installment's monthly charge and keeps settled debts behind one line.
- On a phone, the "Add to Home Screen" guide shows on the third day you open Prime instead of on the very first open.
- For now, a Developer sees the numbers in another member's chat room (they are no longer hidden), to find where and when an error happened.

### Fixed
- Notifications: a to-do is counted under To-dos, no longer under Budgets (the Budgets tab and its section now agree), and anything more than a week away sits under Later, not This week.
- Assistant on a phone: the page no longer scrolls a little under the composer.
- Home no longer shows a percent beside Wealth's change when the month started below zero, and the accounts card no longer shows 0% bars on every account when Wealth is negative.
- Recurring no longer shows a bill as paid this month when its payment is dated after today; it waits under "Entered for a later day" instead.
- Service due says only what is past once something is ("5.720 km past"), writes km with a thousands mark and lists the nearest first.
- The Calendar no longer says "Nothing on this day" above a day's spending.
- An asset's warranty says it ended once its last day has passed.

## 0.1.26 · 2026-12-18

### Added
- The assistant shows how sure it is, as "Prime-1.3 92%", with a small dropdown of how the score adds up, and another dropdown of what it read to answer.
- When the assistant is under 80 % sure, it also asks an AI model. A message with no amount is just asked for the amount, which is faster.
- An "Ask AI instead" link under an answer sends that message to the AI model once.
- The assistant learns your categories from your own entries and guesses the category of a new one, even with a typo.
- You can ask the assistant to compare two periods ("this month against last month"), to show income against spending by month, and for transactions above an amount.
- The latest-transactions answer marks income with + and its own colour.
- A Developer can open another member's chat read only, with numbers hidden.
- A copy button on every answer; a welcome with four example questions; the model's name in the chat header; on a computer, Ctrl K search and the bell are together on the top bar.

### Changed
- The chat looks and works like the other chat apps (assistant-ui); the old one is kept at /chat/legacy for now.
- A long written answer opens folded; "Read the full answer" shows the rest. Answers lead with the point and use short bullets, and say plainly when there is no data instead of guessing.
- The Sheets sync reads eight tabs per request, so it uses less of Google's quota.

### Fixed
- The daily limit on AI calls used a value the database refused, so every AI call was cancelled before it started. It works again.

## 0.1.25 · 2026-12-18

### Changed
- Home puts its numbers first, then Needs attention and the assistant line; a problem with the spreadsheets is one short line that opens Notifications, and to-dos are no longer shown twice.
- Home and Accounts call the household's total the same name, Wealth (Kekayaan), since open debts are not counted yet.
- A budget gone over fills its whole bar with one red that gets deeper the further over it is, with a mark where the budget ended, so 103 % and 436 % no longer look alike.
- Dates in lists and sentences are written with the month's name in your language (25 Des 2026); date fields still take dd/MM/yyyy.
- Sen and cents sit on the line after the comma, a little smaller and lighter, instead of small and raised.
- Notifications are grouped into Overdue, Today, This week and Budgets as plain rows; red is kept for what is late or over, and a budget says how much it is over with its percent, furthest over first.

### Fixed
- Menus and pick lists (categories, accounts, time zone, every ⋮ menu) are now plain white in the light theme, no longer dark and see-through, so their text is easy to read.
- Delete in a ⋮ menu is red again, so it stands apart from the other choices.
- The × that closes a form panel or a message is now read out in your language, and on a phone it is as big as the other buttons.
- On a phone, buttons, fields, pick lists and menu rows are at least 44 px tall, so small ones like Pay, Undo and the edit pencil are easier to tap.
- The quick questions under the assistant on Home (Balance, Budget left, Bills) are in your language and wrap instead of scrolling sideways.
- Text fields, pick lists and date fields have a clearer edge, and a switch that is off is easy to see in the light theme.
- A checkbox and the assistant's message box show a clear outline when you reach them with the keyboard.
- Charts write short numbers the same way as the rest of the app (`17 M`, `3,8 jt`), with your decimal sign.
- A bill, debt or installment saved without a name now says "Write a name." instead of a general error.
- After asking to be unlocked, the message now says you can also wait 15 minutes.
- The time zone list in Settings has a search box.
- On a phone, the last row of a page and a message are no longer hidden behind the raised Assistant button.
- Choosing a layout in Settings no longer shows a message over the choice; the screen itself changes.
- Bills and Debts with nothing in them offer the Add button in the empty list too.
- A day in the Transactions list that adds up to 0 is no longer green.
- Home has the same house icon in the sidebar as on the phone tab bar.
- Small text (the Notifications count, Ctrl K, the time under a chat message) is now at least 12 px, and a red button keeps readable text when the pointer is on it.
- A table in an assistant answer (balances, spending, budget left, entries, bills, to-dos) shows five rows and a "Show N more" link that opens the rest, instead of a plain "and N more". Answers from before this change keep their old text; ask again to get the full list.

## 0.1.24 · 2026-12-17

### Changed
- Only a Developer can give the Developer role. An Admin adding a login or changing a role no longer sees Developer as a choice.
- Home's Latest activity is now shown only to Developers. Admins and members see their open to-dos in its place, the late ones first.

### Fixed
- A link to the sign-out address no longer signs you out by itself, so another site cannot log you out. The Log out button works as before.
- The chat uses only a Gemini model that can write text and is offered in its picker.
- A repeating bill's start date must be between 1990 and 2100, and a very old bill no longer slows every page that checks bills.
- "Forgot password?" and "Request unlock" now answer in the same time whether or not the login exists.
- The chat's privacy mask also hides amounts written in words.
- Five wrong current passwords in Settings now lock the login for 15 minutes, as at sign-in. "Forgot password?" and the assistant's daily model limit can no longer be passed by sending many requests at once, and connecting AI apps, linking Telegram and the gas-station suggestion get limits a script cannot get around.
- A new password, "Sign out other devices", "Sign out everywhere" and a lock now also turn off the member's API keys and connected AI apps, so a key or app made from a lost phone stops working too. Reconnect your own AI apps (for example Claude) after one of these.
- Password reset, login details and unlock emails link to the app's configured address (APP_URL, or Vercel's production address), never to an address taken from the request.
- An Admin can no longer edit, lock, unlock or set a new password for a Developer's login. Signing it out and sending it a reset email still work.
- Changing your email address in Alerts now asks for your current password, because password reset links go to that address.
- "Forgot password?" sends at most 3 links an hour to one login, and asking for an unlock again while one is open no longer emails the Admins again.
- After signing in, a "next" address with a hidden tab or line break goes to the dashboard instead of possibly another site.
- Connecting an AI app: a wrong request now stays on Prime's own page instead of being sent on to the app's address, and the page no longer tells other sites whether you are signed in.
- No other website can show Prime inside a frame anymore.
- The chat uses only a model its picker offers, even if a request names another.
- An opening balance no longer counts as income or spending on Home, in the cash flow chart, in budgets or in the assistant's answers. It still counts in the account balance.
- After 5 wrong passwords an account is now locked for 15 minutes and then opens by itself, instead of waiting for an Admin. A lock an Admin sets still stays until it is lifted.
- A lock from wrong passwords now only stops signing in with a password: you stay signed in on your devices, and your API keys, AI apps, Telegram chat and notices keep working. A password reset or a new password from an Admin also lifts it. Many sign-in attempts sent at the same moment can no longer get past the limit of 5, and signing in by email needs the exact address.
- A file import no longer accepts a group category (one that has sub-categories), the same as the entry form.
- A small import file built to unpack into gigabytes, or to spread one range over millions of cells, is now refused instead of slowing or stopping the app for everyone.
- "Sign out other devices", a new password, a password reset and a lock now also unlink your Telegram chat and cancel unused reset links and app connection codes. Link Telegram again afterwards. A key, app connection or Telegram code being made at that same moment is no longer kept, a device that was signed out gets no more notices, and changing your email address cancels reset links sent to the old one.

## 0.1.23 · 2026-12-17

### Added
- Chat understands more of how corrections are typed: "bukan 2jt tapi 2750000", "kategorinya ride"; reads "2jt 750" as 2,750,000; "tf ke mandiri suami" goes to Mandiri, not a choice with Mandiri CC; "cek tabungan" shows the balances.
- Fuel: each fill-up says which fill it is at its station, and every 25th at one station has a badge.
- Search the menu: every page and setting by name, from the sidebar or Ctrl+K on a computer and on top of Menu on a phone.
- Home sums up the whole household: debts, to-dos, vehicles, the next important date and assets, and the latest activity (who added, changed or deleted what).
- Home has a quick line to the assistant, with saldo, sisa budget and tagihan one tap away.
- Assets are shown as cards, with a placeholder picture.
- Settings → Developer: Test connection for the AI providers (Gemini and the Vercel AI Gateway), with each one's own reason when it fails.
- Chat understands more ways to correct an entry ("bukan, kategorinya …", "itu masuk …", "nominalnya 50rb bukan 40rb") and to ask: what is left of a budget, where the money went, unpaid bills, what was just recorded, and a savings account by its purpose.

### Changed
- Chat reads "1jt 500rb" as 1,500,000; two amounts need a word between them ("servis 1jt oli 500rb").
- Fuel no longer repeats "Filled 50 times at this station" on every fill-up.
- Chat takes a typed category more loosely, and no longer asks an unreachable AI model twice for one message.
- Opening a fuel or service expense shows its form, with a button to the log, instead of jumping to the Fuel or Maintenance page.
- Menu: maintenance and what is due are one entry with two tabs, Vendors sits beside it, the profile menu lists the household settings, and the phone's Menu shows pages before settings.
- Settings: Developer is three tabs; the test email moved to Email sender, where an Admin can use it; downloading a copy joined the spreadsheets as one Data page; API keys is now Connections & API, where everyone sees and disconnects their own AI apps.
- Switches and choices in Alerts and Profile save as they are changed.
- Fuel types and the chat review's parts are tabs.
- Transactions filters work like Vercel's and Excel's: a checklist per field with search and Select all, several ticks at once, no "is" or "is not". The vendored ReUI filter and cascader code is gone.
- Unit tests run on two workers with longer waits, so a full run neither freezes a slow machine nor times out.
- Notification categories have an icon and a count, and the alerts setting has its own name apart from Notifications.
- Shorter headings and hints across the app, one name for each thing (menu and page agree), and consistent Indonesian wording (Anda, rekening, rumah tangga).

### Fixed
- Settings → Developer no longer fails to open after a connected app has changed data; the change history names the app.

## 0.1.22 · 2026-12-17

### Added
- Fuel: each vehicle shows its refuelling habits (distance and days between fill-ups, cost per km, a month at that pace, an estimate of the next one) and how the last full tank did against the ones before. A figure that cannot be right is marked and left out of the averages; an odometer that does not fit names the entry it clashes with.
- Connected apps and API keys can now read and change vehicles and other assets, fuel types, fill-ups, service rules and services, vendors and important dates, and mark reminders done.
- Fuel shows one vehicle's fill-ups as a timeline, each month with its cost, distance and KM per litre against the month before. A fill-up opens to its price, efficiency, station and how often you filled there.

### Changed
- Home on a computer starts with the four figures (net worth, card debt, bills, budget), then the charts.
- Home on a phone starts with the four figures too (Bills and Budget first, then net worth and card debt), then Needs attention, quick actions and the month's net.
- Bills and Budget on Home open their pages, and every item in Needs attention opens what it is about with one tap anywhere on it.
- Saving a transaction: on a phone the Save button is full width and larger, and in every form sheet Save stays at the bottom while you scroll.
- On a computer in a narrow window, the menu on the left folds to icons so the page keeps its width.
- Spending by category on Home is a list of bars, largest first, with each full name, amount and share; a red bar means over budget. Eight show, then Show all.
- The last tab on a phone is called Menu instead of Profile, since it holds every page and setting, and every group in it is a list of rows instead of rows beside icon tiles.
- The service-due page is called Service due instead of Tasks, and the sidebar group with To-do and Important dates is called Planner instead of Home, so no two names read alike.
- Assets and Important dates have Add beside the title, like Recurring, Debts and Categories.
- Fuel lists your fills first and the fuel types below them.
- A new fill-up starts from the vehicle's last one (fuel, price, account, station). The nearest gas station is looked up only when you tap the location button.

### Fixed
- Spending by category on Home had two "See all". The one in the title now opens every category's bar with a table of the subcategories; the button under the list and the ⋮ menu are gone.
- Connecting another AI app (OAuth): the request's `state` goes back exactly as sent (it was cut at 500 characters), a desktop app may listen on any local port, a resource with a trailing slash is accepted, and a refused sign-in is now noted in the error log. Refresh tokens and https addresses are as strict as before.
- The accounts on Home no longer scroll inside their card on a computer: all five show.
- Card debt no longer says no card owes money when a card owes but has no payment day; it asks for the payment day instead.

## 0.1.21 · 2026-12-17

### Changed
- Home shows what needs attention higher up, above the four figures.
- Quick actions: See more now opens Fuel, Maintenance, To-do and Important dates; Transactions and Accounts are on the tab bar.
- In the menu, Categories and Analytics accounts moved below the daily pages.
- Installment months and repeat intervals (bills, important dates) have − and + buttons, like the card days on an account.

## 0.1.20 · 2026-12-16

### Added
- Fuel (beta): fuel types with their price, and fill-ups that add their own expense in Fuel, work out litres from cost and show KM per litre between full tanks.
- A new fill-up suggests the nearest gas station from OpenStreetMap when the phone allows location. The position is rounded to about 100 m and sent by the server with nothing about you.
- Adding a vehicle can take its tax, plate and insurance due dates, saved as yearly reminders (the plate every 5 years). They are listed and reminded under Important dates.
- Vehicle detail (beta): cost this month and per KM, KM per litre, the next service and a timeline of fill-ups and services.
- Important dates (beta): birthdays, documents and vehicle dates, once or repeating, reminding only the members you choose.
- Tasks (beta): services that are overdue, due soon or watched. A service coming due also shows on Home and Notifications and joins the lunch reminder.
- Maintenance (beta): say what each asset needs and how often, and log each service. A cost also adds the expense, which follows the log when you change or delete it.
- Assets (beta): keep your property, vehicles, gadgets and appliances, link the purchase entry, and mark them sold or disposed. Vendors, the workshops and services you use, are under Settings.

### Fixed
- Chat: typing an account name in answer to "Which account?" saves the entry again, also after an earlier balance question.
- When two budgets of one category cover the same month, the one that starts later now applies; before, they were added together.
- On narrow phones the chat send button no longer goes past the edge of the screen, and the chat page no longer scrolls by a few pixels.
- Your message appears in the chat as soon as you send it, not only when the reply arrives.
- A question about something no category is called ("sisa dana fashion") goes to the AI model first, which now knows your category names.

## 0.1.19 · 2026-12-16

### Added
- The assistant reads a transfer between your own accounts ("tf ke mandiri suami dari cimb 100rb") and saves both sides, with one Undo.
- It understands amounts written as words ("dua puluh ribu"), spending from one account ("pemakaian cc"), two balances added together, "lihat transportasi ada apa aja" for the latest entries, and a mistyped "aldo" for "saldo".

### Changed
- The assistant remembers more: a short follow-up ("yang BCA?") asks the last question again, "why" and "compare" questions go to the model when one is picked, and the model now also sees your previous message (within ten minutes).
- It guesses better without a model: your own "cash" before your partner's, the most used accounts first, and the category of the last entry with the same words.
- A description is saved tidy: the first word gets a capital letter and extra spaces or commas are removed.
- "Prime-1.1" replaces "Dictionary only" as the default in the chat: the dictionary reads first, and only what it cannot read goes to an AI model. When a model fails, the next free one is tried, the paid gateway last.
- Prime answers small talk ("halo", "makasih", "bisa apa aja") and remembers your last six messages from the past half hour.
- Ask about last month, this or last week, yesterday, this year or a named month ("pengeluaran bulan november"), or follow up with "kalo bulan lalu?".
- Correct a saved entry by writing it ("salah, harusnya 30rb", "ganti akun ke gopay"): the reply shows it before and after, with Undo.
- A question about one category or group ("sisa budget makan", "pengeluaran transportasi") answers for that one only, not everything.
- Forgot the categories? While asked for one, write the group ("lihat transportasi ada apa aja") and pick from the list.
- A mistyped word ("kpoi", "gopey") is guessed from your own words and offered first; it is never saved by itself.
- An amount under a thousand ("bensin 50") asks which you meant, thousands first. "tadi malam" means yesterday.
- A Developer sees the chatrooms and can export another member's chat with every number shown as 9. Admins and members see only their own.
- An entry written in the chat drops "beli", "jual" and "bayar" from its description ("beli kopi" is saved as "Kopi"); "top up" stays.
- Casual typing reads right: "goceng", "ceban", "goban", "25rebu", "tunai", "kartu kredit", "2 hari yg lalu", "semalem". A refund is no longer filed as an expense, "salah" or "ga jadi" no longer starts an entry, and paying a card bill or drawing cash is saved as a transfer.

### Fixed
- A model that fails now records why, and after three failures in five minutes it is skipped for a while instead of making every message wait.
- Two database functions behind saving and the change history could be called from outside the app without signing in. They are now closed; only Prime itself uses them.
- Connecting an AI app (Claude, Claude Code) to Prime over OAuth no longer gets stuck at sign-in. The connect page now stands on its own: it signs you in on the page when your session has ended, keeps the app's request while you do, shows which account it will connect with a "Use another account" button, and its Connect and Cancel buttons always send the app an answer.
- Builds no longer fail when Vercel reuses an old build cache: the build now creates the database client itself before building.
- Exporting the chat no longer leaves an empty file. The button now fetches the chat first: if that fails (for example a session that ended) it says so instead of saving an empty file, and on a phone it opens the share sheet so the file can be saved to Files or sent on, which an installed app on an iPhone could not do with a download.

## 0.1.18 · 2026-12-16

### Added
- The Assistant chat now looks like Claude's: it fills the screen, only the messages scroll, and the bot's answers can show tables, lists, links and code. Balances, spending, budget, bills and to-dos come as real tables.
- Each chat message shows its time, a pill per day (Today, Yesterday, the date) opens a calendar with a dot on days that have chat, and tapping a day jumps there.
- Example questions to tap in an empty chat and after something the bot could not read.
- Under a saved entry, Category and Account buttons fix it in place, next to Undo.
- A chat review page for Developers: counts of what the bot did and did not understand, and the phrases it could not read, each with a one-tap way to add it as a keyword. No message text is stored for the counts.

- The assistant reads more of how people write: "kopi25rb", "1jt500rb", "1.250.000,50", month names, weekdays ("senin", "last friday"), "3 hr lalu"; "saldo cc" shows just the CC accounts.
- You can answer the bot's question by typing ("mandiri cc" after "Which account?"), not only by tapping. Two questions in one message ("saldo dan tagihan") are both answered. A list ("indomaret 20rb, sempol 10rb, susu jahe 25rb pake cash istri") saves one entry each, asks once for a shared account, and one Undo takes them all back.
- An optional AI fallback for the chat (Gemini, picked from a selector in the chat box, off until picked, also fixes typos and capitals in the description): when the dictionary cannot read a message, a model reads it and the bot asks you to confirm the category with its guess on top. Every call is recorded with the reason (no text, no amounts) and shown on the chat review page, so the dictionary can learn from it and the model is called less.
- The assistant on Telegram (Developers, beta): get a code from the chat header, send it to your bot, then write to it like in the app, with buttons for the account, the category and Undo. Replies show Reading, Checking and Asking labels so a wait never looks stuck.
- An MCP door (Developers, beta): other AI apps can read your data, and with your consent change it, through `/api/mcp`, signed in with an API key or with OAuth 2 (a consent page, read-only by default, and a Connected apps list with Disconnect in Settings → API keys). See docs/21-MCP-DOOR.md.
- The chat box is laid out like Claude's (the text field on top; a plus, the model, dictation and send below). When the dictionary cannot place a message and a model is picked, the model picks which read tools to run and writes the answer in its own words; the picker offers the newest free Gemini models and a Show all models list.
- Vercel AI Gateway as a second AI provider: its models appear in the chat's model picker, and it steps in when the picked Gemini model fails.

## 0.1.17 · 2026-12-15

### Added
- An Assistant chat, still a beta that only Developers see: ask for a balance, this month's spending, the budget left, bills due or open to-dos, or write "kopi 25rb cash" to add a transaction (with Undo) or "todo: beli galon" to add a to-do. Messages are stored encrypted.

- A pop-up a few seconds after you open Prime asks you to allow notifications, once per phone or computer. Not now waits a week; Don't ask again stops it.

### Changed
- The sen of every amount, also inside sentences such as "Spent Rp 1.200,50 of Rp 3.000.000", is now drawn small and raised, like on the big numbers.

### Fixed
- Adding several transactions in a row no longer sends a notice for each one. Others get one notice, then no more for 10 minutes, and a phone shows only one new-transaction notice at a time.

## 0.1.16 · 2026-12-15

### Changed
- In Settings, Security, "sign out other devices" now sits under the list of devices.
- On a phone: a bell with the unread count on Home, and Notifications on Profile.
- Quick actions start with Expense, Income, Transfer and Recurring; See more groups Add and Open.
- Every page on a phone marks its tab and has a way back.
- Categories and Analytics accounts are in their own Setup group. One icon for each page everywhere.
- Calendars keep the same height in every month, so the month arrows no longer jump on a computer.
- To-do: a shared household list (add, assign, tick off, edit, delete) with a push to the person it is for.
- A notice when another member adds a transaction, and a lunch digest of what is due or overdue by push and email.
- The month picker lists each year newest first too: Dec to Jan (and Q4 to Q1, H2 to H1).
- Budget: tap a row to see what is left, edit it or open its transactions; every row says what is left; Add is at the top.
- Settings, Developer: a second test push shows how the unlock request notice reads on a lock screen.
- Accounts on a phone: the accounts come first; an account opens on its transactions, with the charts under Summary.

### Fixed
- Auto pay bills no longer report an error in the overnight job after recording the payment.

## 0.1.15 · 2026-12-15

### Added
- Reminders are now written overnight for bills and credit card payments coming due, and marked done the night after they are paid.
- Done on a bill or card payment in Notifications and on Home removes it for everyone. Notifications groups them as Overdue, Today and This week.
- Push notices can be turned on per phone in Settings, Alerts. Admins get one when someone asks to be unlocked.
- See which devices are signed in, and from where, in Settings, Security, and sign any of them out. Admins see every member's in Members.
- Everyone signs in once more after this update.

## 0.1.14 · 2026-12-14

### Added
- Change history for Developers on Settings → Developer: who changed what, from where, with old and new values.

### Changed
- New installment takes a one-time admin fee, outside the debt. The fee and a charge already due are recorded when you save.
- Spending by category on Home shows every category, no longer the top five and "Other".

### Fixed
- On a phone, a credit card with open installments no longer makes its card on Accounts wider than the screen.

## 0.1.13 · 2026-12-14

### Added
- New installment on Debts: a credit card purchase paid monthly. One form makes the debt, with what is still open, and a monthly bill that records each charge. The card's balance holds only what was charged; its limit also counts the installments still to come.
- Guide, on Profile and in the account menu: step by step for a monthly card purchase, money borrowed or lent, and analytics accounts.
- On a debt, Mark as principal picks an entry already linked as the money the debt started with, so it is not counted twice.
- New office entries are tagged to the Office Balance analytics account.

### Changed
- Date range: a third pick clears the range instead of starting a new one, and the days no longer preview a range under the pointer.
- Spending by category on Home is a map of tiles sized by what was spent: hover or tap a tile for its amount, budget and subcategories.
- Line charts are drawn smooth.
- An analytics account that received more than it spent shows Surplus instead of a negative amount.
- In Transactions, a group's total sits beside its name, apart from the amounts.
- Prime's page and install descriptions start with Personal Resource & Inventory Management.
- A budget's start and end month use the same picker as every other date.
- A debt paid by a monthly bill no longer offers to record the loan money, and Post repayment records the bill's payment.

## 0.1.12 · 2026-12-11

### Added
- The entry form shows which recurring bill and debt an entry is linked to, under More, where you can set, change or remove the link. More opens by itself when the entry has a link.

### Fixed
- Editing an entry right after adding it no longer fails: for a few seconds the new row could not be saved again.
- A split no longer offers an Analytics account that was never saved.

### Changed
- While an entry is being saved, its row is faded and cannot be tapped, selected or deleted until the save finishes.
- The project documents were rewritten where they were out of date or unclear. Nothing changes in the app.

## 0.1.11 · 2026-12-10

### Added
- A Notifications page: bills due, card payments and budgets gone over, by category, each with its latest 20; Admins also see the notice about saves and the spreadsheets. Home's Needs attention See all opens it.
- Settings → Developer shows the queues: saves waiting for the database and changes waiting for the spreadsheets, with their tries and last error. Switch on Live to watch them refresh every 5 seconds. A ring beside it counts down to the next read; tap it to read at once.
- On a computer, Recurring lists each section as a table, with Pay and Edit on every row.
- Category icons: every category has one, shown beside its name across the app; change it in the category form by searching any of lucide's icons, in English or Indonesian. On Home's spending and the Budget page the icon stands beside both the name and the bar.

### Changed
- Home warns Admins only about saves that really failed, and every notice says what to do. A save that is still being retried says nothing.
- A save that fails says "Not saved" and opens your entry again, so you can press Save once more.
- Every date field opens the same calendar as a date range, with Cancel and Apply.
- Home's spending draws a budgeted category with the Budget page's bar, so the two pages show it alike.
- Auto pay shows as a badge beside a bill's name.
- Category cards have one column per entry tab: Expense, Income, Transfer and Office.
- Analytics accounts fills the page's width like the other pages.
- "Use this device's time zone" is a small link under the time zone.
- Home's net worth shows how much it changed this month as well as the percent, green when it grew and red when it fell.
- Needs attention reads more easily: the name in bold, the detail smaller, the amounts standing out.
- On a phone, Spending by category and Where the money is show the name on its own line, with a shorter amount (Rp 3,8 jt) and its percent under the bar.

### Fixed
- An account's Month by month table stays inside its card; months are named short (Dec 26).
- Editing or adding an entry on the Reconcile page, or on Transactions after opening the graph or calendar, saves again. Before, the form closed and nothing was saved, with no message.
- If a save fails, only that entry goes back in the list; another save still running keeps its row.
- Fewer database and spreadsheet calls: editing a split or transfer, linking rows, deleting many rows and the API's bulk changes each use one read and one write instead of one per row. A spreadsheet push that Google turns away (quota, outage) now waits for the next run instead of retrying every row alone.
- Opening a page shows one loading skeleton, not a general one and then the page's own.
- While a page loads, its placeholder has the page's own shape: Budget, Recurring, Debts, Categories, Analytics accounts, Notifications and Reconcile no longer show a form's outline, and Home on a phone matches its cards.
- The calculator keeps its own sum: the amount changes only when you press ⏎ (or Enter), and closing it otherwise leaves the amount as it was. Enter on a computer no longer clears the sum.

## 0.1.10 · 2026-12-09

### Added
- Auto pay on a recurring bill: a bill paid by itself, like one on a credit card, has its payment recorded overnight on its due day. It starts on for a new bill on a credit card.
- The entry form learns from your entries: every night it works out which words of a description go to which category, and suggests that category when no keyword matches.
- "Most used" accounts under the Account field, as for categories.

### Changed
- Add expense, Add income, Transfer and a bill's Pay open the form on Home itself, without going to Transactions or Recurring first.
- The calculator groups the digits as you type (12.500), the amount follows every key, and closing the keypad keeps the total: Enter is no longer needed.

### Fixed
- Home no longer warns Admins of server errors after every save while the database still waits for its latest update.

## 0.1.9 · 2026-12-09

### Added
- A project guide to thirteen small animations, for reference.

### Fixed
- A new transaction could go to the spreadsheet instead of the app and not show in the list until the next sync. A save now fails with a message you can retry instead.
- A busy or slow database connection is tried again before a save or a page gives up.
- A save that cannot be written right away is kept and written later, up to five tries. Home tells Admins while any wait, and Sync now tries them at once.

### Changed
- Home tells Admins and Developers how many errors the server logged in the last 24 hours; Developers open the error log from there.

## 0.1.8 · 2026-12-08

### Added
- Pay on Home: a bill in Needs attention opens its payment on Recurring, dated today.
- A full-screen calculator for amounts on a phone, with the sum worked out as you type.
- A floating Add button on the phone's Transactions while the page's own Add is scrolled away.
- Account rows and cards have a menu with Edit account and Reconcile (right-click or long-press on a card).
- A savings account shows its gain or loss over 12 months: the growth less what was deposited.
- Category groups fold.
- Debts: Link to an asset, shown as coming soon.
- Each Transactions group folds and shows its count and total.

### Changed
- The database is read and written through Prisma, which also runs the migrations (`pnpm db:migrate`). The server needs `DATABASE_URL` (Supabase's Transaction pooler); the Supabase URL and service key are no longer used.
- Transactions is back to its search box and filters (the Odoo-style search bar is gone), Group by Date, Person or Account, and the List view only.
- The transaction form asks amount, description, category (suggested from the description), account, then date and person; the analytics account and Split are under More.
- The phone's tab bar has larger icons, smaller captions, and your avatar on Profile.
- Home: Quick actions has a title and See more opens all ten in a dialog; the month's net has no caption and its day-by-day table is behind ⋮; Net worth's change is an arrow and a percent; each account row shows its share of Wealth; spending rows show their percent.
- Charts: Show details sits in a ⋮ menu instead of a button under the chart; a change has an up or down arrow.
- Accounts: Where the money is is a grid of name, amount and percent; bank marks are larger; Edit is Edit account; Month by month is a table of six months.
- Reconcile: a breadcrumb instead of a back arrow, statement period, statement balance and book balance in one row, finance terms, and the Transactions table under it.
- Budget: past 100 % a line fills in bands that darken each further 100 %; lines are in columns on a computer; Add is on the Budget lines header.
- Recurring: a bill's sheet has Pay and Edit before its history, which scrolls; only open debts can be linked.
- Debts: cards in a grid; the actions come before the entries, which scroll; buttons read Post repayment and Increase principal.
- Categories take the full width on a computer; form explanations are in info tips.
- Explanations under titles moved into an ⓘ tip beside the title on every page, so screens show names and numbers.
- The phone's More tab is now Profile.
- Accounts shows one total, Wealth: the Total in IDR and the active accounts total are gone, and so is the sum on Home's accounts.
- Home: the shortcuts sit in a card, the accounts are a short list (the five largest) with See all, and spending by category shows name, amount and bar, with the detail in a sheet.
- On a phone each day of the transactions list is a card; Profile's groups are cards.
- Home on a phone is built from cards: each section has its title and See all inside, like on a computer. Net worth and Card debt take the full width so a balance with sen fits.
- A chart's "Show as a table" opens in a sheet (from the bottom on a phone, the right on a computer) with the chart again above the numbers, instead of unfolding under the chart.
- List pages have one header row: Add and the view switch side by side.
- Budget's total leads with what was spent; the budget is the smaller line beside it.
- Debts' totals on a phone are one row each, so a large sum never breaks.
- About: the version leads its card, and the sections read as sections.
- Long explanations stop at a comfortable line length; bill amounts stay beside their names.

## 0.1.7 · 2026-12-08

### Added
- Budget, Recurring and Debts pages: a budget per category against what was spent, bills with their periods and what is due, money borrowed and lent with what is still open.
- One view switch on every list page: List, Cards, Graph and Calendar where they fit. Each page remembers the view per device.
- Transactions: a Graph of money in and out by month and a Calendar by day; a day opens the list for that day.
- Accounts as a table on a computer, by type with each type's total. Cards stay on the switch.
- Amounts show their sen, small and raised like a banking app (Rp 117.276²⁴).
- About in Settings: this change log, the version, and every feature with what it needs.
- A manifest in every feature folder (what it is, what it needs, what it owns), checked against the code.

### Changed
- Categories and Analytics accounts moved from Settings into the sidebar's Finance group. Old links still land.
- Balances, sums and reconcile round to sen instead of whole rupiah, so a statement balance matches exactly.
- Home's latest entries are the ones entered or changed last, not the latest by date.
- Reconcile keeps its date range, sums and typed balance on the page; a new range moves the list at once.

### Fixed
- The sync no longer pulls a tab while a queued rename touches it.

## 0.1.6 · 2026-12-08

### Added
- REST API at /api/v1 for every feature: list with filters, get, create, change and delete, one or many, with an OpenAPI description.
- API keys: every user makes keys that sign in to the API as them, with their role or lower and any lifetime from 5 minutes.
- Categories in groups one level deep, with a note per category; categories are archived, never deleted.

### Changed
- The category restructure ran on production: 640 rows moved, totals unchanged.
- "Mobil vario" and "mobil beat" suggest Fuel.

## 0.1.5 · 2026-12-07

### Added
- Home in a 12-column card grid: stat tiles, cash flow, spending against budgets and Needs attention.
- Sheets read budget: requests are counted, and a busy spreadsheet shows a clear message.

### Changed
- Five chart colors made from the brand hue; the main series carries most of the ink.

### Fixed
- Home's card debt counts every card that owes, also one without a due day.
- Date ranges pick days on a tap, in the order tapped.

## 0.1.4 · 2026-12-07

### Added
- Import transactions from an xlsx template, checked by SHA-256 so a file is never imported twice.

## 0.1.3 · 2026-12-07

### Added
- Supabase first: the household data lives in Supabase and the spreadsheets are kept in step.
- Accounts as a dashboard: wealth over time, shares, and balance and flows per account, rebuilt in the background after saves.
- Bank and e-wallet logos on account cards, with search for any brand.
- Filter chips on Transactions: is and is not, several picks, amount ranges.
- One date range picker for transactions, reconcile, analytics accounts and the account charts.

### Changed
- The server draws the first screen of list rows (Transactions from 5.6 s to 2.2 s), and a plain entry shows in the list at once.
- Desktop content up to 1440 px.

### Fixed
- Typography across the app: headings by role, a 12 px floor, fonts for Chinese, Japanese and Korean.

## 0.1.2 · 2026-12-06

### Added
- Reconcile an account against its real balance.
- The midnight job: exchange rates and the spreadsheet mirror.
- Lists copied into older year spreadsheets; links by name with id formulas.
- Rules for bill periods and status (no page yet).

### Fixed
- An interrupted rename is undone; pasted emails are trimmed.

## 0.1.1 · 2026-12-06

### Added
- Sign in by username or email; a clearer password reset.

### Changed
- Spreadsheet reads share one server cache, so pages read the sheets less.

### Fixed
- Settings no longer fails while loading its data.

## 0.1.0 · 2026-12-06

### Added
- Foundation: sign in and roles, Settings, members, the spreadsheet connection, six languages, phone and desktop layouts, and the app on the home screen.
- Transactions, Accounts, Categories, Analytics accounts and Home, read from and written to the household spreadsheets.
