# 2. DESIGN: UX system, benchmarks and screens

**Status:** Sections marked 🟡 are proposals for screens that are not built yet. The visual rules live in the root [`DESIGN.md`](../DESIGN.md).
**Last updated:** 2026-12-18
**Related:** [1 PRD](01-PRD.md) · [3 ARCHITECTURE](03-ARCHITECTURE.md) · [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md)

---

## 0. Visual direction ✅
Moved to the root [`DESIGN.md`](../DESIGN.md) on 2026-12-04 (DS1): identity, dials, palette and tokens, type, layout, voice, motion, component rules and the check before a screen is done. Every screen is checked against it.

---

## 1. UX system ✅
One place for how Prime behaves: where a page lives, how a screen reads, how an action works. The root [`DESIGN.md`](../DESIGN.md) says how it looks and points here for anything about flow. Every rule has an id (`UX-…`), where it came from and where it shows; a screen is checked against them before it is done ([`DESIGN.md`](../DESIGN.md) §10).

### 1.1 Principles (laws of UX the owner adopted, 2026-12-18; all 30 of lawsofux.com, plus the Gutenberg principle)
Each law is a lens, not a rule: the rules in 1.2 to 1.5 are what it became here. A law is adopted only for the part that serves the household; a trick that pressures the person is left out (see 1.7 C2).

| Law | In short | What it means in Prime | Seen in the app | Left out |
|---|---|---|---|---|
| **Parkinson's law** | The more time a task is given, the longer it takes: keep flows tight | Defaults first (date today, account last used, category suggested), a form of at most five fields before More, a due date said plainly ("due in 3 days") | Transaction form order; the amount keypad | Fake scarcity ("only 1 left"), guilt streaks |
| **Serial position effect** | The first and the last of a sequence are remembered best | Put the key thing first and the next most-used last; the middle is for the rest | Tabs: Home first, Menu last; stat tiles first on Home; Needs attention right after them | None |
| **Zeigarnik effect** | An unfinished task is remembered; a progress mark keeps it | Show how far something is, and where to continue | Budget bar and "left or over"; bills due; to-dos; debts repaid so far; an import in progress | Nagging push for the sake of return visits |
| **Selective attention** | People miss what is not relevant to their goal | One thing per block that matters; the rest quiet; red only for late or over | Clean screens; notifications as plain rows, red only for late or over; five-block first screen on Home | None |
| **Jakob's law** | People spend most of their time on other apps, so they expect yours to work the same way: follow the common pattern | A bottom tab bar, a back arrow top-left, a bell for alerts, a sheet for a form, a ⋮ for row actions, red for delete, a search box at the top of a list; a new pattern only with a reason | Tab bar; Menu as a list of rows; the chat copies Claude's chat | See 1.7 C1 (centre button) |
| **Hick's law** | The more you show, the longer it takes to decide: limit options, highlight a default, split a long flow into steps | At most five tabs; a menu group of at most seven rows; Add offers three choices (Expense, Income, Transfer) with the likely one first; a form shows its default chosen (date today, last account); a flow of more than about five fields is split into steps (UX-A7) | Tab bar; quick actions; Money's four tabs; the transaction form's More | None |
| **Fitts's law** | Big, close targets are hit faster than small, far ones (on a phone, by thumb) | 44 px under a finger; the main action large and within the thumb's reach (bottom half of the screen); a destructive action never beside the main one | Base controls grow on touch; tab bar; sheets from the bottom; the floating Add | See 1.7 C10 (an Add at the top of a page) |
| **Miller's law** | People hold about 7 (± 2) items in short-term memory: group content into chunks | Lists of more than seven are grouped under headers; long numbers and codes are chunked (card and phone numbers); forms are split into groups of fields; menus into groups | Menu groups; spending groups; short amounts on a phone; account numbers in groups | None |
| **Von Restorff effect** | The item that looks different is the one people remember: highlight one key action, use contrast sparingly so it works | One filled (primary) button per screen; the raised Chat tab is the one different tab; red appears only where something is wrong; one accent colour, not several | Primary button; the centre tab; destructive red | Decorative colour, several highlighted things on one screen |
| **Gutenberg principle** | The eye travels in a Z from top-left to bottom-right: put the call to action at the end of the path | The first thing read sits top-left (the title, the key number); the action that ends a flow sits bottom-right (a form's Save, a confirm's Delete); on a phone, bottom, in the thumb's reach | Sheet footers (Cancel left, the action right); Home's key tiles top-left | See 1.7 C11 (an Add at the top of a page) |
| **Aesthetic-usability effect** | People see attractive designs as easier to use | A calm, consistent look is part of usability: one radius scale, one spacing scale, the theme's tokens only | Clean screens; the theme | Decoration that adds nothing |
| **Choice overload** | Too many options overwhelm (the paradox of choice) | Same lens as Hick: fewer options, a default, a "More" for the rest | Transaction form's More; quick actions | None |
| **Chunking** | Information grouped into meaningful pieces is easier to hold | Group, label and space: a menu group, a day in the transaction list, a card number in fours | Menu groups; day cards | None |
| **Cognitive bias** | Systematic errors in judgment shape decisions | Do not exploit them (anchoring, loss aversion, false urgency); defaults help the person, not the app | See 1.7 C2 | Dark patterns |
| **Cognitive load** | The mental effort needed to use an interface | Remove what does not help the task: one job per screen, no caption lines, recognition over recall (a list to pick from, not a code to remember) | Clean screens; pick lists | None |
| **Flow** | Absorbed, energised focus | Do not break a task with a surprise: no modal in the middle of typing, saves shown at once, the keypad opens without a keyboard | Optimistic saves; amount keypad | Interruptions that sell |
| **Goal-gradient effect** | Effort rises as the goal gets closer | Show how near the end is (a step line, a budget bar, a debt repaid so far) | UX-A7, UX-R3 | None |
| **Law of Prägnanz** | Complex shapes are read in their simplest form | Simple shapes, plain icons, one stroke weight; a chart is a line or a bar, not a 3D object | Running net line; spending bars | Decorative charts |
| **Law of Similarity** | Similar-looking things are read as one group, and as one function | Things that do the same look the same (every row in a list, every ⋮ menu, one icon per page); things that differ look different (UX-R12) | One icon per page; list rows | None |
| **Law of Uniform Connectedness** | Things joined by a line or a frame read as related | A bar joins a label to its figure; a card frames a section; a stripe joins a selected row | Budget bar; selected-row stripe | None |
| **Mental model** | A compressed picture of how a system works, from what we know | Names and places follow what a household already says: Money, Wealth (one total), Bills, Menu; a page does what its name says | Money tab; one Wealth | A new word for a known thing |
| **Occam's razor** | The fewest assumptions wins | The fewest rules, screens and settings that do the job; before adding a setting, ask whether a default would do | One Add pattern; one theme menu | None |
| **Paradox of the active user** | People skip manuals and start at once | A screen works without reading anything; help is small and in place (an info tip), never a tour before use | Info tips; the guide is a page, not a gate | An onboarding wall |
| **Pareto principle** | About 80% of effects come from 20% of causes | Find the 20% used most and put it first and near: the most used accounts, the likely category, the quick actions | Most used accounts on Home; suggested category | None |
| **Peak-end rule** | An experience is judged by its peak and its end | The end of a flow says plainly what happened and what comes next ("Saved Rp 25.000 for Coffee", with Undo); the peak is the moment a number answers a question | Saved reply; toasts | None |
| **Postel's law** | Be liberal in what you accept, conservative in what you send | Accept "25rb", "25.000" and "25k", dates as words or dd/MM/yyyy, a name with the wrong letter; send and store one clean form | Chat dictionary; the amount field | None |
| **Tesler's law** | Some complexity cannot be removed, only moved | Move it to the system, not the person: the category is suggested, the rate is looked up, the balance is worked out | Suggested category; sync | None |
| **Working memory** | A small store that holds what a task needs right now | Keep what the person needs in view: a form keeps what was typed when going back, a sheet shows the figure it acts on, a step line says where you are | UX-A7; sheets that show the row | None |
| **Doherty threshold** | A reply under about 400 ms keeps the person in flow | A save is shown at once, a skeleton for a load, a timeout for every outside call | Optimistic saves; loading states | None |
| **Law of Proximity and Law of Common Region** | Nearby things, and things in one bounded area, are read as a group | One card per section, flat rows inside it; a button sits by what it changes | Lists are rows in one card | None |

### 1.2 Navigation rules
- **UX-N1 Tabs.** The phone has five tabs: Home, Transactions, Chat (centre, raised), Money, Menu. Only pages used every day are tabs. *Laws:* Hick, serial position, Fitts. *Since:* 2026-12-18 (audit 014).
- **UX-N2 One home per page.** A page is reachable from one place in navigation. A shortcut elsewhere (a Home card, a chat reply) is a shortcut, not a second home. *Law:* Jakob.
- **UX-N3 Money is one place with four views.** Accounts, Budget, Recurring and Debts are a row of underlined tabs on every one of their list pages (`components/tabbar/money-nav.tsx`). An account's own page is a detail page and keeps its back link. *Owner:* 2026-12-18 (D2).
- **UX-N4 Groups by task.** Money, Things (Assets, Fuel, Maintenance, Vendors), Plan (To-do, Important dates, Calendar), Setup (Categories, Analytics accounts), Experimental (Developers: Progress, Design system, Design draft, Chat review). Reports sits in Money. No group of one: the phone's Menu opens with Notifications under no heading and puts Setup's two lists under Money; Settings → Developer closes the App group. The Design draft, drawn for a computer, is left out of the phone's Menu. On a computer /more opens Settings, because the sidebar already lists every page. *Owner:* 2026-12-18 (D3), 2026-12-17; redesign stage 3, 2026-12-18.
- **UX-N5 Back.** A page that is not a tab root has one way back, top-left on a phone (`components/back-link.tsx`), the breadcrumb on a computer. Reconcile keeps its breadcrumb (owner, audit 011). Every page marks one tab; Menu's pages mark Menu, read from the nav groups (`MENU_ROUTES`).
- **UX-N6 Alerts are always in reach.** Home has the bell with the unread count, Menu lists Notifications, and the Home tab carries the same count as a badge on every page (`countUnread` in `dashboard.attention.ts`, the bell's own rule; read again as the path changes). *Source:* audit 014 N5, register C6.
- **UX-N7 Device decides the layout.** Phone and computer are separate screens picked by the server, never by window width; tablets get the phone one ([`DESIGN.md`](../DESIGN.md) §5).

### 1.3 Layout and read-flow rules
- **UX-R1 Three zones on Home.** Now (the key numbers and what needs attention), Do (ask, add), Look (net, accounts, spending, latest). The first screen shows only Now and the start of Do. *Laws:* serial position, selective attention, Parkinson.
- **UX-R2 The figure answers first.** A page opens with the one number the person came for, then the detail. Labels sit with the figure (a unit or period in 12 px muted text); headers carry no caption, the explanation is an info tip ([`DESIGN.md`](../DESIGN.md) §5, Clean screens). *Laws:* selective attention.
- **UX-R3 Progress is shown, not asked for.** Anything with an end (a budget, a debt, a to-do list, a bill cycle) shows how far it is and what is left or over. *Law:* Zeigarnik.
- **UX-R4 Section headers have one shape.** The title (and its info tip) on the left; on the right at most one link, See all or Add; a ⋮ only for secondary actions. *Law:* Jakob, proximity.
- **UX-R5 A summary is short.** A Home block shows a few rows and See all; detail opens in a sheet or its own page. Lists are flat rows in one card.
- **UX-R6 Colour is for meaning.** Red (`destructive`) means "careful": late, over, an error, or a delete that cannot be undone, and nothing else. Green only for growth. Everything else is neutral or the accent. A theme's accent is never reddish or greenish, so these two meanings cannot be mistaken for it ([`DESIGN.md`](../DESIGN.md) §3).
- **UX-R9 One thing stands out.** A screen has one filled primary button and one most prominent block; the rest is quiet (secondary, outline, ghost). Colour and size that differ are spent only on what matters (the key action, a problem), so they still work. *Law:* Von Restorff, Hick.
- **UX-R10 The Z path.** On a screen with one thing to do (a form, a sheet, a confirm), the title and first field sit top-left and the main action ends the path: bottom-right on a computer (Cancel to its left), full width or right at the bottom on a phone, sticky when the form scrolls. On a page for reading (Home, a list), the key figure sits top-left and nothing competes with it. *Law:* Gutenberg, Fitts.
- **UX-R11 What is selected stands out.** A selected item (a segmented choice, a chosen row, a swatch, an active tab) is the one thing in its group that is filled or ringed in the accent: a filled `primary` segment with its text inverted, a row tinted `primary/10` with a 3 px accent stripe on its start edge, a swatch with an accent ring and a check. A grey wash alone is not enough. Never colour a selected item red or green. *Law:* Von Restorff; owner 2026-12-18.
- **UX-T1 The theme is the member's, on the device.** Settings → Theme sets the mode (light, dark, auto), an **accent** (teal by default, then cyan, sky, blue, indigo, violet, purple, amber) and a **base** for the background and text (tinted by default, then slate, gray, zinc, neutral, stone). No accent is reddish or greenish, so red (`destructive`, `expense`) and green (`income`, growth) keep their meaning (a test keeps every accent 30° of hue away from them). The choice is two attributes on `<html>` (`data-accent`, `data-base`) set before the first paint from `localStorage` (`lib/theme.ts`); it is not in the database, so it follows the device, not the account. *Owner:* 2026-12-18.
- **UX-R12 Same look, same function.** Things that do the same look the same everywhere (a list row, a ⋮ menu, a page's icon, a primary button); things that do something different look different (a destructive button is red, a selected item is filled). A line, a bar or a frame joins what belongs together. *Laws:* similarity, uniform connectedness, common region.
- **UX-R7 Phone and computer share the blocks.** Each page has one list of blocks and their order; the phone and computer frames arrange the same blocks, so a change of read order is made once (`<page>.blocks.ts`, from the next page touched).
- **UX-R8 Short points with icons beat a paragraph.** Anything the person must scan (what a feature does, the steps of a flow, a notice with causes, an empty state's next steps) is two to five short lines, each with its icon, one idea per line, not a block of prose. A paragraph is for a thing read once (the guide). Info tips and sheets keep to this too. *Laws:* Miller, selective attention; NN/g on scanning.

### 1.4 Action-flow rules
- **UX-A1 One Add pattern.** Adding happens inside the related screen: the page header's Add opens the form as a sheet (bottom on a phone, right on a computer); on a phone a round Add also floats at the bottom right once the header's has scrolled away (C10). There is no global Add button; the chat can also add an entry and shows what it saved with Undo. *Source:* Q I2, audit 014 F1, D1.
- **UX-A2 A row opens a sheet; a thing with a history opens a page.** A row of money you act on (a transaction, a budget line, a bill, a debt, a notice) opens a sheet with its figures and its actions first. A thing with its own history and sub-pages (an account, an asset, a vehicle) opens a page. *Source:* audit 014 F3.
- **UX-A3 A row's actions.** Tap = the sheet. The ⋮ menu: Edit, Duplicate, Delete, in that order, destructive last and apart, on a phone and a computer. The word is **Edit** (owner 2026-12-18; was Details, 2026-12-05).
- **UX-A4 Delete asks first, always.** A hard delete is only after a confirmation (docs/06-AGENTS.md §3, data safety): a restored row would get a new `app_id` and lose its links, so there is no Undo toast for a delete. Undo stays where nothing is deleted (the chat's saved reply). *Source:* audit 014 F4, register C5.
- **UX-A5 A form saves, toasts and closes** (`hooks/use-save-action.ts`). Defaults first, optional parts under More. The amount opens a keypad on a phone.
- **UX-A7 A form of several steps shows where you are.** A flow with more than one step (an import: file, check, confirm; a reconcile) shows a step line on top ("Step 2 of 3" with the step's name and a bar), keeps what was entered when going back, and ends on the step that does the work. A single-step form shows none. *Laws:* Zeigarnik, goal-gradient (the nearer the end, the faster people go), Doherty.
- **UX-A8 A destructive action is red and says what goes.** Delete, Unlink and Reset use the `destructive` variant (red) in buttons, menu items and the confirm dialog's action, and sit apart from the main action (not beside Save, last in a menu). The confirm names what goes ("Delete 3 entries?"), so a reflex tap is not a yes. *Source:* Nielsen's error prevention; DESIGN.md §9 confirm dialog.
- **UX-A9 A button says what happens next.** The label is a verb and, where the screen does not already name it, the object: "Save expense", "Pay bill", "Delete 3 entries", "Create account", "Send to chat"; not "OK", "Submit", "Yes" or a bare "Save" on a form that has two things to save. A short label stays where the title beside it names the object (a page header's Add, a card's See all) and for a pure close or back (Cancel, Close). The label is the same word in the confirm as on the button that opened it. *Source:* NN/g descriptive labels, Nielsen's match with the real world.
- **UX-A10 A choice shows its default and is short.** A pick list offers the likely choice first and selected (the last account used, today, the category suggested); more than about seven options are grouped or searchable; a flow of more than about five fields is split into steps with the progress of UX-A7. *Laws:* Hick, Miller.
- **UX-A11 Take input liberally, store it cleanly.** An amount accepts "25rb", "25.000", "25k" or a sum; a date accepts words or dd/MM/yyyy; a pasted value is trimmed; what is saved is one clean form. A wrong input says what to fix, next to the field, without losing what was typed. *Laws:* Postel, working memory.
- **UX-A12 End a flow well.** The last thing after a save, a payment or a delete says what happened, in the person's words, with the figure, and what is next (Undo where nothing is deleted, See transactions). *Law:* peak-end rule, goal-gradient.
- **UX-A6 The fastest path to the common action.** Money in or out is at most three taps from anywhere: the page's Add, then the form; or one message to the chat.

### 1.5 Product rules (from before 2026-12-18, kept)
- **Phone first.** Bottom tab bar on phone, sidebar on desktop. Everything must work one-handed on a small Android screen.
- **Fast entry.** A normal expense takes a date (default today), an account, a category suggestion, and an amount. The amount field has a calculator.
- **Who and when.** Rows show the person who recorded them.
- **Formats.** Money is shown as `Rp 1.250.000`. Foreign accounts show their own currency and the IDR value. Dates in text are words in the reader's language (`25 Des 2026`); date fields take `dd/MM/yyyy` (owner 2026-12-18). English is the default language; Indonesian, Korean, Japanese, Simplified and Traditional Chinese live under `/id`, `/ko`, `/ja`, `/zh-Hans` and `/zh-Hant` (owner, 2026-12-05). Each user picks one in Settings → Profile.
- **No global quick-add button** (Q I2): see UX-A1.
- **Tables.** TanStack Table with a density toggle (compact or comfortable).
- **View modes** (owner, 2026-12-08). Every page that lists records offers the same switch: List, Cards, Graph and Calendar where they fit, and a record opens in its form sheet ([DESIGN](../DESIGN.md) §9 "View modes"). Per page:

  | Page | Modes (first is the default on a computer) |
  |---|---|
  | Transactions | List, Graph (money in and out by month), Calendar (entries by day) |
  | Accounts | List, Cards (the list first everywhere, redesign stage 4) |
  | Budget | List, Cards, Graph (budgeted spending against the budgets, last 6 months) |
  | Recurring | List, Cards (a column per section), Calendar (due dates and payments) |
  | Debts | List, Cards (Borrowed, Lent, Settled columns), Graph (repaid and open per debt) |
  | Categories | List, Cards (a column per type) |
  | Analytics accounts | List, Cards |
- **Theme.** Teal Ocean with light and dark mode (root [`DESIGN.md`](../DESIGN.md) §3).
- **One toast system:** the base-ui toast mounted by the layout.
- **Touch and contrast basics.** Touch targets of at least 44 px and readable contrast in both themes.
- **Online only.** Show a clear offline message, no offline writes.
- **PWA.** Standard install, PNG icons, and an "Add to Home Screen" guide on the third day the app is opened on a phone (redesign stage 3: not on arrival), and any time from Settings → Profile.

### 1.6 Conflict protocol: adding a new UX rule or system
When a rule the owner brings conflicts with one here, do not append it and do not pick quietly. Ask, and show:
1. the two rules side by side, each with its source and date;
2. the **strength** and the **weakness** of each, for this app and these users (a household, mostly on phones, in several languages);
3. a **recommendation: keep or change**, and why;
4. what else would change if the new rule wins (screens, tests, messages).
The owner's answer is written in 1.7 with the date. A rule that does not conflict goes straight into 1.1 to 1.5 with its id, source and date.

How to add a reference: put the law or system in 1.1 (what it says, what it means here, where it shows, what is left out), turn what it asks into rules in 1.2 to 1.4, and check the register in 1.7 for a clash.

### 1.7 Decision register
| # | Rules | Decision | Why | Date |
|---|---|---|---|---|
| C1 | Jakob's law (a raised centre button is Add) against UX-N1 (the raised centre button is Chat) | **Keep Chat in the centre.** Strength of Chat: it adds an entry too, so it is the more flexible button, and it answers questions. Weakness: people may look for Add there. Offset: every page's header has Add (UX-A1), Home has the shortcuts card | The owner chose Chat: "bisa add transaction juga, lebih flexible" | 2026-12-18 |
| C2 | Parkinson's law examples (urgency, "only 1 left", streak guilt) against the calm voice ([`DESIGN.md`](../DESIGN.md) §7) | **Adopt the law, drop the pressure.** Tight flows and honest deadlines yes; false scarcity and guilt no. Strength of the tricks: they raise return visits. Weakness: they erode trust in a family app people must rely on | Recommended by Claude; the owner may overrule | 2026-12-18 |
| C3 | "No caption lines" ([`DESIGN.md`](../DESIGN.md) §5) against selective attention (a figure with no meaning) | **Split:** headers stay clean; a figure keeps a short unit or period line (UX-R2). Strength of no captions: a calm page. Weakness: a number nobody can read | Audit 014 R2 | 2026-12-18 |
| C8 | New rule "red for destructive actions" against UX-R6 as first written ("red only for late or over") | **No conflict with the owner's rules; UX-R6 was too narrow.** [`DESIGN.md`](../DESIGN.md) §3 already gives `destructive` to deleting, errors and overdue, and §9's confirm dialog uses a destructive action. R6 now says red = careful: late, over, error, undoable-never delete. Strength: one colour, one meaning ("stop and look"). Weakness: late and delete share it, so colour alone does not say which; the icon and the words do | Claude, from the new rule | 2026-12-18 |
| C9 | New rule "a button says what happens next" (UX-A9) against today's generic labels ("Save", "Done", "Add") | **Decided: verb + object where the button has the room** (owner: "kalo button nya memang width nya banyak is okey kalo plus obj"). Form submit buttons now read "Save entry", "Save account", "Save budget" and so on (`common.saveAs`, six languages); a tight place keeps the short word (a page header's Add, a card's See all, Cancel). Strength: no doubt what a tap does. Weakness: longer, so not on a narrow button or a toolbar. Left for later: fuel, maintenance and settings forms, whose page title already names the object | Owner | 2026-12-18 |
| C10 | Fitts's law (main action within the thumb's reach) against UX-A1 (a page's Add sits in its header, at the top) on a phone | **Decided: both** (owner: "boleh tuh, di header"). The Add stays in the header, and on a phone the round floating Add (`components/floating-add.tsx`) shows at the bottom right while the header's Add is out of view: Transactions, Budget, Recurring and Debts. A computer never shows it. Strength: Add is under the thumb on a long page. Weakness: it covers the last row's edge and is a second highlighted thing next to the raised Chat tab | Owner | 2026-12-18 |
| C11 | Gutenberg principle (the call to action at the end of the Z, bottom-right) against UX-A1 (a page's Add in its header, top-right) and UX-R1 (Home's Do zone in the middle) | **Decided: adjust, as recommended** (owner: "sesuaikan"). A form or sheet ends bottom-right (UX-R10); a list page keeps Add in the header and gets the floating Add on a phone (C10); Home stays a page for scanning, with Do in the middle. Strength of moving Add to the end: the eye lands there. Weakness: a long list has no end | Owner | 2026-12-18 |
| C4 | The five-block first screen (UX-R1) against "stat tiles first" (owner 2026-12-17) | **Compatible.** Stat tiles are Now | Audit 014 R1 | 2026-12-18 |
| C5 | Undo toast on delete (audit 014 F4) against the data-safety rule "hard delete only after a confirmation" | **Keep the confirmation; no Undo for a delete; the confirmation may also be given in the chat** (built: "hapus kopi" in the chat asks, and only Delete or a typed yes deletes; docs/07-AI-FALLBACK.md rule 5). Strength of Undo: faster, calmer. Weakness: a deleted row cannot come back as itself (new `app_id`, links lost, sheet and database both written), so Undo would be a copy, not an undo. Strength of asking first: nothing is lost by a slip. Weakness: one more tap | Owner: "f4 yes confirm" | 2026-12-18 |
| C6 | Home tab badge for unread notifications (N5) against "no new query without a measurement" ([17 PERFORMANCE](17-PERFORMANCE.md)) | **Built, with the bell's own count** (owner: "do that"). A stored count would go stale between the midnight job's runs and could differ from the bell, so the badge runs `attentionFor` through a server action after the page has drawn, on the cached sheet reads. To measure with `pnpm perf` when the owner asks | Owner, 2026-12-18 | 2026-12-18 |
| C7 | The Home rethink by the Opus review (audit 014 R1) against five earlier owner decisions | **Open**, see audit 014 R1 | Waiting for the owner | 2026-12-18 |

---

## 2. Benchmarks
The two apps below are reference points for interaction ideas only. Prime keeps its own architecture (Supabase kept in step with Google Sheets) and its own decisions.

### Seruma (shared family app): what we borrow and what we skip
Source: https://seruma.app/hello/ (read 2026-11-30). This is a marketing page. Its claims describe what the product says, not what we tested.

**Borrow**
- **One dataset, one login per person.** Husband and wife each have their own login on one family record, on any device. Prime has the same shape with `Suami`, `Istri`, `Kids` logins.
- **A "today" view first.** Its home screen answers "what is the state of the family today" in one list: budget still safe, a bill due tomorrow, the car service on Saturday. Prime's dashboard grows a "Today" block from the reminder rows in R2.
- **Every entry shows who recorded it.** A row shows an initial, the name, the category, when, and a signed amount. Prime's transaction rows show the Person.
- **Instant notice to the others.** The page says one person's entry notifies the other immediately. Prime adopts this as an optional per-user push (Q71).
- **One notification, one task.** The page describes a single reminder for a single thing. Prime's daily digest lists items so the user can act on each.
- **Seen tabs in its demo:** Home, Budget, Calendar, Maintenance, Couple, Goals. Prime keeps Home, Transactions, Bills, Assets, More, and puts Budget, Calendar and Goals (savings accounts with a target) behind More or inside those tabs.
- **Calendar with maintenance in one schedule.** Family agenda, vehicle service and home maintenance appear together. Prime's calendar view shows recurring items, planned entries, important dates and maintenance due dates together.
- **Balance sheet idea.** Its reports say "assets minus debts" and export to Google Sheets and Excel. This is the same question as our wealth definition (Q65). Prime already stores data in Sheets, so no export feature is needed beyond the PDF.

**Skip (not in scope)**
- Salary split into pots, investments with live prices (gold, stocks, mutual funds), mortgage and installment calculators (fixed, flat, stepped interest), couple conversation cards and journal, paid plans and payment flow.

- Its security claims (HTTPS, hashed passwords, AES-256 for sensitive data, daily encrypted backups) are claims we did not verify. Prime's own rules are in the authentication and security doc.


### Drivvo (vehicle costs): what we borrow and what we skip
Source: https://www.drivvo.com/en/ (read 2026-11-30). Positioning: "Know what your vehicle costs per km". Free app for Android, iPhone and web.

**Borrow**
- **Fill-up entry with the economy shown early.** Every fill-up has price, amount and gas station. The app works out the fuel economy of each tank and shows when it gets worse. Drivvo promises the first economy figure at the second fill-up. Prime does the same with `is_full_tank`: the first KM per liter appears at the second full-tank entry.
- **One history timeline per vehicle.** A single list mixes the month's fill-ups, expenses and services. Prime shows the same on the asset detail screen.
- **Services with date, odometer and place.** The history proves how well the vehicle was looked after. Prime's maintenance log has date, odometer, vendor, cost and notes.
- **Reminders by date or mileage.** Taxes, insurance, registration and services notify before they are due, and the list shows how long until each. Prime shows "due in N days" or "due in N km" on the Tasks screen.
- **Cost per km and per month.** Reports add fuel, maintenance, insurance and taxes into cost per km and per month, with a month-by-month chart. Prime shows cost of ownership per vehicle on the asset detail screen.
- **Expense types** (insurance, taxes, parking, tolls, fines) each under its own type. In Prime these are normal categories.

**Skip (not in scope)**
- "Where to refuel" price map: it needs crowd-sourced prices. Prime only detects the nearest station from OpenStreetMap data and does not show prices.
- Routes and mileage log, income from rides or freight, fleet management, driver checklists with photos, Android Auto and CarPlay.


---

## 3. Navigation and screens
Sketches show structure only. Colors and spacing come from the current theme. The desktop layout of each screen follows the owner's Figma draft in `design/figma-draft/`; which draft page shapes which screen, and what is not taken from it, is in the root [`DESIGN.md`](../DESIGN.md) §0.

### 3.1 Navigation
Phone and desktop are separate layouts that the server picks by device, not by window width (owner, 2026-12-05; [`DESIGN.md`](../DESIGN.md) §5). Phones and tablets get the phone layout; a narrow desktop window keeps the desktop one. Settings → Profile → "Layout on this device" can pin Phone or Computer (for an iPad, which reports itself as a Mac).

Phone: bottom tab bar with up to 5 tabs, forms and filters as bottom sheets. Desktop: the current sidebar, forms as side sheets. There is no global quick-add button (Q I2). Adding happens inside the related screen.

```
 [ Home ] [ Transactions ] [ Chat ] [ Money ] [ Menu ]       (now, 2026-12-18)
```
- The rules for tabs, groups and back are UX-N1 to UX-N7 above. Money holds Accounts, Budget, Recurring and Debts as a row of tabs on each page; Menu is the profile card, then the other pages by group as lists of rows, the settings, dark mode and Log out. A phone has no sidebar. (Earlier targets with Bills and Assets tabs were dropped, owner 2026-12-18.)
- Home: dashboard.
- Transactions: list and form.
- Bills: recurring and debts (R2).
- Assets: assets, maintenance, tasks, fuel (R3), shown as underlined tabs ([`DESIGN.md`](../DESIGN.md) §9).
- Menu: Assets, Fuel, Maintenance, Vendors, To-do, Reports, Calendar, Important Dates, Notifications, Categories, Settings.

### 3.2 Login and recovery (Foundation)
```
+-------------------------------+
|             Prime             |
|  Household money, assets and  |
|  reminders                    |
|                               |
|  Username  [______________]   |
|  Password  [______________]   |
|  [          Sign in         ] |
|  Forgot password?             |
+-------------------------------+

Locked state:
|  This account is locked after |
|  too many failed attempts.    |
|  [ Request unlock ]           |
```
- "Forgot password?" asks for the email address and sends a reset link. The link opens a screen with a new password and a confirm field.
- "Request unlock" notifies Admin by email and push. Admin unlocks from Settings, Users.

### 3.3 First login: Add to Home Screen (Foundation)
```
+-------------------------------+
|  Install Prime on your phone  |
|  Android: [ Install ]         |
|  iPhone: Share, then          |
|  "Add to Home Screen"         |
|  [ Not now ]                  |
+-------------------------------+
```
Shown once at the first login. It can be reopened from Settings.

### 3.4 Settings (Foundation)
One page per section (`/settings/profile`, `/settings/alerts`, `/settings/security`, `/settings/categories`, `/settings/analytics-accounts`, for Admin `/settings/members`, `/settings/spreadsheets`, `/settings/email-sender`, `/settings/data`, and for Developer `/settings/developer`); `/settings` opens Profile. While in Settings the sidebar lists these pages instead of the app's, under "Your account", "Household" and "Developer", with "Back to Prime" on top (owner request, 2026-12-04). Last, under "App", **About** for every member (owner, 2026-12-08, after Odoo's Settings > About): the version this deployment runs with its release date (and the build commit on Vercel), what is new in it and the earlier versions folded, from the root `CHANGELOG.md`, and every feature from its manifest grouped by category, with its status, the version it arrived in and the features it needs. The change log and the features' summaries are in English, like the docs. Admins get a clean management view: the design draft, job runs, the error log and debug mode belong to the Developer role (2026-12-05). In debug mode a Developer sees a collapsible debug bar (user, role, time zone, spreadsheets, render time) and row ids in forms. Categories (Q96) and Members (F8) are added to that list. Vendors left it on 2026-12-17 for its own page beside Maintenance (`/vendors`). Also 2026-12-17: `/settings/data` joined `/settings/spreadsheets` as the Data page (the old link redirects), the test email moved to Email sender (Admins may send it), and API keys became Connections & API. Each spreadsheet field has an "Open in Google Sheets" link.
```
Settings
 Profile      name, language, timezone (default: phone), region format
 Alerts       email address, receive email (on/off), push (on/off), instant notice (on/off)
 Security     change password, app lock (later)
 --- Admin only ---
 Members      list, add member, role, person, lock/unlock, new password, sign out everywhere
 App          sender Gmail address and name, email on/off
 Data         [ Download non-secret data ]
 --- Developer only ---
 Developer    debug mode (on/off), server errors (latest 100, clear), last job runs
```

**Guide** (owner, 2026-12-14; stages in [8 IMPLEMENTATION](08-IMPLEMENTATION.md) §12): `/settings/guide`, for every member, listed on Profile and in the sidebar's account menu. Never help that only a hover shows: a phone has no hover. One block per task with a few numbered steps and a button to the page. Buttons and fields are named with the screen's own message keys, so the guide cannot drift from the labels; every claim about behaviour matches the code.

### 3.5 Dashboard v1 (R1)
Built 2026-12-05 as a banking-style home (root [`DESIGN.md`](../DESIGN.md) §2): greeting, a line to the assistant with saldo, sisa budget and tagihan one tap away (2026-12-17; phone and computer, the reply opens in Chat), the month's net panel with money in and out, four shortcuts (Add expense, Add income and Transfer, which open the form on Home, then Recurring; See more has the pages no tab leads to), then Needs attention above the stat tiles (2026-12-17), account cards that scroll sideways on a phone, latest entries, the ones entered or changed last (`updated_at`, owner 2026-12-08), a transfer or split once. On a computer (2026-12-05, owner) Home is a 12-column grid of tiles without the shortcuts:
```
| Net, November (4)     | Latest entries (8)              [See all] |
| income · expense      |  (H) Groceries            -185.000        |
|-----------------------|  (W) Gaji                +12.500.000      |
| Accounts (4) [See all]|  ...  the list scrolls inside the tile    |
|  Mandiri   4.500.000  |                                           |
|  ...  scrolls inside  |                                           |
```
The sketch below is the original plan; the current Home is the card grid in [`DESIGN.md`](../DESIGN.md) §9 "Home cards".
```
Prime                       [bell]
------------------------------------
November 2026
 Income    Rp 12.500.000
 Expense   Rp  7.320.000
 Net       Rp  5.180.000
------------------------------------
Accounts
 Mandiri       Rp  4.500.000
 Cash Suami    Rp    350.000
 CIMB USD   $1,200  (Rp 19.440.000)
 [ See all ]
------------------------------------
Recent
 23/11  Groceries       -Rp 185.000
 23/11  Tarik tunai      Rp 100.000
------------------------------------
Quick access: Transactions | Accounts | Bills | Reports
```
R2 adds a "Today" block above the accounts (bills due, digest items, from the reminder rows). Budget, wealth and forecast blocks arrive with R4. Each transaction row also shows who recorded it (the Person).

### 3.6 Transactions list (R1)
Phone (`transaction-list.phone.tsx`, 2026-12-05):
```
Transactions
[ search description ........ ] [≡ 2] [+]     Filters (with the count set) opens a bottom sheet
Today                                          Group by, Month, Account, Category, Person, amounts
(H)  Groceries                   -45.000  ⋮    [Clear filters]          [Show entries]
     Indomaret · Cash Suami
(⇄)  Transfer >                 -100.000  ⋮    a tap opens a transfer or split to show its legs
     Tarik tunai · Mandiri → Cash Suami
```
- A tap on a row opens the form from the bottom; ⋮ has Duplicate (plain rows) and Delete. No checkboxes on the phone; deleting several is a desktop task.

Desktop (`transaction-list.desktop.tsx`):
```
Transactions         [filters] [density]  [ + Add ]
[ search description ...........]
[All time]  Account v  Category v  Person v  Amount v     ([All time] opens the date range picker)
[ 2 selected   Delete selected   Clear selection ]      (only while rows are picked)
---------------------------------------------------------------
[ ] Person   Category / Description           Amount      ⋯
Today
[x] (H)      Groceries                        -45.000     ⋯
             Indomaret · Cash Suami
[ ] (W)  >   Transfer                        -100.000     ⋯
             Tarik tunai · Mandiri → Cash Suami
---------------------------------------------------------------
```
- Column order (owner, 2026-12-05): checkbox, person avatar, category, description, account, amount, ⋯ menu. In a narrow desktop window the description and account join the category cell on a second line; from desktop width they have their own columns and the person's name shows beside the avatar.
- Group by Date (default), Person or Account with a joined toggle group; the grouped field becomes the header rows and leaves the columns, and the Date column comes first when the grouping is not by date. Remembered on the device.
- Opens on all time (owner, 2026-12-05), newest first, 50 rows a page. Grouped by day, the days after today start folded, so Today is near the top (redesign stage 4). The list is windowed (owner 2026-12-05, `use-virtual-rows.ts`, TanStack Virtual): only the rows near the screen are in the page, and the next 50 load by themselves when you scroll near the last loaded row, on the phone and the computer, on Transactions and on an account page. "Load more" stays at the end as a fallback, and with "Try again" when a page fails. The period filter narrows it: any range of days, months, quarters or years from the shared date range picker (owner, 2026-12-06; [`DESIGN.md`](../DESIGN.md) §9), with "All time" to clear it; an account page uses the same default.
- Rows with the same `group_id` collapse into one line that expands.
- Tap a row to open its details (the form). The ⋯ menu: Details, Duplicate (plain rows, a new entry dated today), Delete. A transfer or split opens as one form (owner 2026-12-05): a tap on its row or one of its legs, or Details in its menu. The form has no type tabs; for a transfer it shows date, person, from, amount, to and description, for a split the lines, and the line under the title says the whole group changes. Delete there removes every leg after one confirmation. The menu also shows or hides the linked entries. A group made by a log, or of another shape, only shows its legs.
- The checkboxes pick rows for Delete selected. Only rows in view count; a transfer or split goes as a whole. Every delete asks first in a confirm dialog (hard delete).

### 3.7 Transaction form (R1)
```
Add transaction
 [ Expense ][ Income ][ Transfer ][ Office ]
 Date        [23/11/2026]
 Account     [Cash Suami v]        IDR
 Category    [Groceries v]  suggestions: Groceries, Eating out, Fuel
 Description [Indomaret ..........]  -> category suggestion
 Amount      [ 45.000 ]  [calculator]
 Person      [Suami v]   (default from login)
 Analytics   [none v]
 [ Add line ]   (split payment)
 [ Save ]
```
Transfer mode:
```
 From [Mandiri v] amount out [1.620.000]  IDR
 To   [CIMB USD v] amount in [100]        USD
 hint: implied rate 16.200 (current rate 16.180)
```
- When both accounts have the same currency, one amount is enough.
- One transfer may leave from several accounts or arrive in several (owner 2026-12-05, `transfer-fields.tsx`):
  ```
   From [Mandiri v]      [6.750.276]
        [ + Add another From account ]
   To   [CIMB v]        [3.500.000]  ×
        [Mandiri CC v]  [3.250.276]  ×
        [ + Add another To account ]
   Totals  Out (From) Rp 6.750.276 · In (To) Rp 6.750.276 · Out and In match.
   Fees [ + Add fee ]   (an expense in the same group: category, account, text, amount)
  ```
  Every line takes its own amount (no total is filled in for you), and the totals under the lines say whether they match. In one currency what leaves must equal what arrives (fees are paid on top); two currencies stay one account to one account. Up to 10 lines a side, 5 fees, 20 rows in all.
- Editing a transfer keeps each row's own text when it differs from the transfer's (the CIMB leg's "Tf Cimb" stays when the transfer reads "Pembayaran CC").
- Totals (owner 2026-12-05): with more than one line on a side, every line takes its own amount and a box under the lines shows Out (From) and In (To), then "Out and In match" or "In is Rp 250.276 less than Out" while typing. One to one in one currency keeps one amount and To says "Same amount". Problems show in the form before saving (DESIGN.md §10 #11).
- **Link and unlink** (owner 2026-12-05): rows entered one by one (older data, or a transfer entered as separate rows) are picked in the computer table and joined with **Link as one entry** in the selection bar. It is offered when the rows are of one date and make a transfer or split by their types; one of them may be an existing transfer or split, and the others join it (a fee found later joins its transfer). The server also checks a transfer balances. **Unlink entries** in a group's ⋯ menu (computer and phone) makes its rows stand alone again. Only `group_id` changes.
- The type comes from the category, not from the user.
- **Links** (owner, 2026-12-10): under More, a plain entry has Recurring bill, Debt and Analytics account, each with None. More opens by itself when one is set. A transfer or split offers none. A new office entry, a split line too, starts on the analytics account named Office Balance (owner, 2026-12-14).

### 3.8 Accounts, balance and reconcile (R1)
```
Accounts                    [ + Add ]
 ┌ Wealth ─────────────────────────┐ ┌ Where the money is ─────┐
 │ Rp 56.559.884                   │ │ Total in IDR             │
 │ +Rp 19.233.438 since 7 Jun      │ │ BIBIT I    55% ▇▇▇▇▇     │
 │ [1M][3M][6M][1Y][All]  line     │ │ Pluang     25% ▇▇        │
 │ Show as a table                 │ │ 6 more accounts   1%     │
 └─────────────────────────────────┘ │ Below zero: -Rp 348.936  │
                                     └──────────────────────────┘
 Wealth's parts under its number (redesign stage 4): In accounts, Owed to you, You owe (−);
 only when there is more than one.
 Mandiri        BANK     Rp 4.500.000      (list first, cards a switch away; by type)
 Cash Suami     CASH     Rp   350.000
 CIMB USD       BANK     $1,200
 3 empty accounts ▸                        (active accounts at Rp 0, folded)
 Phone: Wealth's number and parts first, then the accounts, then Wealth over time and
 Where the money is.

Account: Mandiri
 Balance  Rp 4.500.000      [Reconcile] [Edit]
 [Balance over time: range, line ] [Month by month: this and last month, in, out, change]
 [Money in and out: last 6 months (4 on a phone), bars with a legend               ]
 Transactions of this account ...

Reconcile (owner 2026-12-08, audit 011: a breadcrumb, one row, finance terms)
 Accounts › Mandiri › Reconcile
 ┌ Statement period          Statement balance       Balance in Prime ⓘ ┐ (one column on a phone)
 │ [ 1 – 23 Nov 2026 ]       [ 4.520.000 ]           4.500.000       │   ⓘ: opening balance, inflows,
 │ Unreconciled difference +20.000            [ Post adjustment +20.000 ]   outflows
 │ (before a balance is typed: "Type the closing balance from the statement to see the difference.")
 └──────────────────────────────────────────────────────────────────┘
 Transactions: the same table as the Transactions page, with its search, filters and
 Group by, limited to the account and the period (the only part that scrolls)
```
**Charts (owner, 2026-12-06).** The accounts pages open like a dashboard. Wealth (every account, office funds left out, open debts netted, at today's rates, Q65) and each account's balance are lines by day, read from `wealth_day` and `account_day`, which are rebuilt in the background after every save that can move a balance (an entry, a category's wealth flag, the spreadsheets in use) and by the midnight job at the new rates; today's point comes from the live ledger, so a new entry shows at once and older days follow within seconds. Under the Wealth number its parts (In accounts, Owed to you, You owe) say how it is made, when there is more than one (redesign stage 4). Ranges 1M, 3M, 6M, 1Y and All, only those shorter than the history; 6M first; then Custom, which opens the date range picker for any span inside the history (owner, 2026-12-06). "Where the money is" is the sorted bar list R4.5 asks for instead of a donut. Every chart has a table view, and the chart code loads after the page. Since audit 011 (owner 2026-12-08) the table is Show details in the chart's ⋮ menu; a change shows an up or down arrow; Balance over time is a clean area with no grid or y axis; Month by month is a six-month table, and a savings account shows its gain or loss over 12 months (the growth less deposits).

### 3.9 Categories (R1)
Its own page in the sidebar's Finance group, next to Analytics accounts (owner, 2026-12-08; it was a Settings section, Q96). `/settings/categories` and `/settings/analytics-accounts` redirect to `/categories` and `/analytics-accounts`.
```
Categories              [ + Add ]
 Groceries      EXPENSE   keywords: indomaret, alfamart
 Salary         INCOME
 Transfer Out   TRANSFER_OUT (fixed)
```
On a computer it is a table with Type, Keywords, Reports, Wealth, Used (entries) and a ⋯ menu (Edit, Deactivate or Activate), sortable, with a search and a type filter; on a phone the list grouped by type (owner, 2026-12-05). In the type order each group comes first with a Group badge and its categories indented under it; every row shows its note under the name. The form has Group (a top-level category of the same type, or none) and What it is for (owner, 2026-12-07). A category is never deleted, only archived (made inactive): old entries, bills and budgets keep it, and new entries cannot pick it (owner, 2026-12-07). The target set, with what each category is for, is in [19 CATEGORIES](19-CATEGORIES.md). Keywords feed the description-to-category dictionary. A keyword belongs to one category. The type is set when the category is made and never changes, because it gives every old row its sign.

**Analytics accounts** sit next to Categories in the Finance group: name, optional IDR budget, dates (one date range picker, "No dates" to clear it, and "No end date" for one still running), and the amount spent so far (expenses minus refunds, in IDR).

### 3.10 Bills: recurring and debts (R2) 🟡
**Built (2026-12-08):** Recurring (`/recurring`) and Debts (`/debts`) are two sidebar items, not tabs. Recurring adds a Later section (due after this month) and Ended; Pay dates the entry inside the period it pays (the oldest overdue one, else the next, never before today). A row opens the bill with its schedule and its last 12 periods. Debts shows what you owe and what is owed to you, then Borrowed, Lent and Settled; remaining is worked out from the linked entries by direction (Q66), not from the sheet's `payment` column, which adds every linked row. Record repayment starts from the last repayment (an installment), Record more from empty; a debt with no starting entry offers "Record the money", which saves it and sets `initial_transaction_app_id` so it is not counted twice; a linked entry that moves money the debt's way can be picked instead (Mark as principal, owner 2026-12-14).
```
Bills                        [ + Add ]
[ Recurring ][ Debts ]
---- Overdue ----
 Electricity   due 20/11   ~Rp 850.000   [Pay]
---- This week ----
 Internet      due 05/12    Rp 450.000   [Pay]
---- Later this month ----
 Insurance     due 28/12    Rp 1.200.000
---- Paid this month ----
 Water         paid 02/12   Rp 210.000   ✓
```
- `~` marks a variable amount (shows last month's amount as a guide).
- [Pay] ("Pay bill"; `id`: "Bayar Tagihan") opens the transaction form already filled: category, account, amount, `recurring_app_id`. The user can change the amount and the account, then saves.
- A period before the latest paid one shows as "Skipped" in the bill's history (Q54).

```
Recurring bill: Internet         [Edit]
 Rp 450.000  every 1 month on day 5   from 01/01/2026
 Reminders: 3 and 1 days before
 History: Dec unpaid · Nov paid 04/11 · Oct paid 05/10 · Sep skipped
```

```
Debts                       [ + Add ]
 Borrowed
  Pak Budi       remaining Rp 6.000.000 of 10.000.000
 Lent
  Adik           remaining Rp 1.500.000 of 2.000.000
Debt detail: [Record repayment] [Record more]
```
- "Record repayment" opens the transaction form with the `Loan Expense` (borrowed) or `Loan Income` (lent) category and the debt link (Q66).
- **Card installments** (owner, 2026-12-14): a purchase paid monthly on a credit card is counted month by month, never as one entry up front. **New installment** on Debts takes the name, card, charge per month, months, first charge and category, and makes a borrowed debt for the whole amount and a monthly auto pay bill on the card that ends with the last charge and points to the debt. An optional one-time admin fee is an expense of its own on the card, dated the first charge and outside the debt; it and a charge already due (the last 7 days, as auto pay) are recorded on save. The card's balance holds only what was charged; "Limit left" and "Limit used" also count what is still open, and the card says how much is in installments.
- A debt paid by a monthly bill names the bill, offers no "Record the money" (that money never passed through an account), and "Record repayment" records the bill's payment (its category, account and link), so auto pay does not charge the period again.

### 3.11 Inbox and Today block (R2) 🟡
**Built (R2.7, 2026-12-15):** one list, not two. Home's Needs attention is the Today block (still the first five) and Notifications is the inbox; both stay worked out live, joined to the reminder rows. A bill shows once however many periods it missed (owner, 2026-12-15: one line, the latest unpaid month; the job skips the older rows), and Done settles its older periods too. Done shows only where a row exists (overdue, or inside the reminder days). Overdue, Today and This week are headings inside the category tabs; budgets follow them.

```
Notifications              [See all]
 Today
  Internet due in 1 day          [Done]
  Oil change Honda Brio in 3 days
 This week
  Ibu birthday on 08/12
 Overdue
  Electricity since 20/11        [Pay]
```
- "Done" marks the reminder done for everyone (shared status). Opening an item marks it read for you only.
- The dashboard "Today" block shows the first three items of this list with a link to it.

### 3.12 Settings: alerts (R2 change)
**Built (R2.5, 2026-12-15):** "Push on this phone" sits above the stored toggles and is about this device only. Developers send a test push from Settings → Developer. "End sessions", a lock and a new password set by an Admin or a reset link also remove the member's devices. Since the session manager (migration 0007), so do logging out, signing a device out, and changing your own password (for the other devices).

```
Alerts
 Email address       [__________]
 Receive email       (on/off)
 Push on this phone  (on/off)
 Instant notice when others add a transaction (on/off)   (Q71)
 To-do assigned to me or completed (on/off)              (Q82)
```
Lock screen text of the instant notice: "A new transaction was added" (Q75).

### 3.12b To-do (R2, Q81) 🟡
**Built (R2.9, R2.10, 2026-12-15):** the page is `/todo`, in the sidebar's Home group and under Profile on a phone. It opens on Open. A to-do's push says only that one was assigned or completed (Q75), goes to the assignee's logins (Bersama is every login), never to the member who made the change, and only with the To-do alert on.
```
To-do                      [All] [Mine] [Open] [Done]
 [ + Add a to-do...                    ] [Suami v] [Add]
 ( ) Buy gas refill          Suami   06/12
 ( ) Pay school trip         Bersama
 (x) Fix bathroom tap        Istri   done 03/12
```
- Quick-add: type a title, pick the assignee (default: my person), press Add. Notes and due date are in the edit sheet.
- One tap on the circle completes or reopens a to-do. Overdue due dates are shown in red.
- Named "To-do" so it is not confused with the maintenance **Tasks** screen (Q26).

### 3.13 Assets and Tasks (R3) 🟡
**Built (2026-12-16):** `/assets` lists the active assets, sold and disposed ones behind a switch; the form links the purchase to an entry within 7 days of the purchase date. Assets are cards, two across on a phone, with the type's icon where a photo will go (2026-12-17). Vendors are a section of Settings (Q96).
```
Assets   [ Assets ][ Tasks ][ Maintenance ][ Fuel ]
Assets                         [ + Add ]
 Honda Brio      VEHICLE   next: oil change in 12 days
 AC bedroom      APPLIANCE next: cleaning in 20 days
 Laptop          GADGET    warranty ends 03/2027
Tasks (due and monitored)
 Overdue    AC living room cleaning (since 15/11)     [Log maintenance]
 Soon       Honda Brio oil change (12 days / 640 km)  [Log maintenance]
 Watching   Honda Brio PKB tax 14/03/2027
```
- Tasks lists only due or soon items. Maintenance lists every rule and maintenance log with full add, edit and delete.

```
Log maintenance
 Asset      [Honda Brio v]   Rule [Oil change v]
 Date       [04/12/2026]
 Odometer   [ 48.900 ]  (vehicles only, required)   last: 48.620 km
 Vendor     [Bengkel Maju v]
 Cost       [ 450.000 ]   Paid from [Mandiri v]
 Notes      [Oil 5W-30, filter]
 [ Save ]   (also creates the expense, Q63)
```
The vehicle detail and fuel entry are in 3.14.

### 3.14 Vehicle detail and fuel entry (R3, Drivvo-inspired) 🟡
```
Honda Brio (VEHICLE)            [Edit]
 Cost this month   Rp 1.250.000
 Cost per km       Rp 1.480
 Fuel economy      13,2 km/l   (after the 2nd full-tank entry)
 Next due          Oil change in 12 days / 640 km
 [ Add fuel ] [ Add maintenance ]
 ---- Timeline ----
 20/11 Fuel   Pertamax 18,4 l   Rp 228.000
 10/10 Service Oil and filter   Rp 450.000
```
```
Add fuel
 Vehicle   [Honda Brio v]
 Date/time [30/11/2026] [14:05]
 Odometer  [ 48.620 ]   last odometer: 48.200 km
 Fuel type [Pertamax v]  price per liter [12.400]
 Total cost [ 228.000 ]  Liters [ 18,4 ]   (each one calculates the other)
 [x] Full tank
 Gas station [ detected from your location, edit ]
 Paid from  [Cash Suami v]
 [ Save ]   (also creates the expense in Fuel)
```
An expense created by a fuel or maintenance entry opens its own form, read only, with a button to the log, where it is changed (Q63; a button since 2026-12-17, not a jump to the page).

---

### 3.15 Important dates and calendar (R4) 🟡
```
Important dates              [ + Add ]
 08/12  Ibu birthday         yearly    remind 7,1
 14/03  Honda Brio PKB tax   yearly    remind 30,7,1  (from asset)
 02/2029 Plate renewal       every 5 years
 20/06  Passport Suami       one time  remind 90,30
```
```
Calendar   < December 2026 >
 Mo Tu We Th Fr Sa Su
  1  2  3  4  5  6  7
           •  ●  
 Tap a day: list of bills, planned entries, dates, maintenance
 Day total: in Rp 0 · out Rp 450.000 · net -450.000
```
- Dots: bills and planned entries. Filled dot: important date or maintenance.

**Built (2026-12-18, R4.2):** `/calendar?month=yyyy-MM`, this month by default, from the shared month grid (`components/month-calendar.tsx`, which now takes a picked day). A computer shows chips in the cells and a side panel; a phone shows dots and the panel under the grid. Bills by due day in the bill's state (paid quiet, overdue red, skipped struck through), important dates (one-off, yearly, every N years), and the next service of each active rule of an asset in use. Today is picked in the running month, else the 1st; the panel lists the day's items (each opens its page) and the day's in, out and net from the transactions, transfers left out, then the month's. Future-dated entries count on their day.

### 3.16 Budget (R4) 🟡
**Built (2026-12-08):** `/budget?month=yyyy-MM`, this month by default, with previous and next month. A total card, then each budgeted category with a bar (red when over), spent of budget and %, the most used first; a group's budget counts its subcategories. This month's bars carry the day-of-month mark, as on Home. Under it the budget lines (start month, end month or open-ended) open the add and edit sheet.
```
Budget — December 2026
 Groceries    Rp 1.850.000 of 2.500.000   ███████░░  74%
 Eating out   Rp   920.000 of   800.000   █████████ 115%  over
 Fuel         Rp   600.000 of   700.000   ████████░  86%
[ + Add budget line ]   (start month, end month or open-ended)
```

### 3.17 Reports (R4) 🟡
```
Reports   [Cash flow][Categories][Accounts][Events][Wealth]
Period [Dec 2026 v]  Person [All v]           [Export PDF]
 Cash flow   Income 12.500.000  Expense 7.320.000  Net 5.180.000
 Wealth      Rp 182.400.000   (after open debts, office funds left out)
 Chart: month by month, last 12 months
```
- Wealth uses the current rate, so its history moves when the rate moves (Q30).

**Built (2026-12-18, R4.4, R4.5):** `/reports?month=yyyy-MM&person=…&tab=…`, this month, everyone and Cash flow by default; previous and next month as on Budget, the person as a select, the tab kept in the address. Cash flow: income, expense and net tiles, the 12 months as the in-and-out bar chart (`FlowChart`) and a table, newest first. Categories: expense then income by top-level group (a group holds its subcategories), each with the month before and its change in %, and for expense a bar against the month's budget (red when over) or "No budget". Accounts: each account's income, expense and net in the month. Events: each analytics account's cost (spending less money back) this month and over the 12 months, with its budget. Wealth: wealth at the month's end, a note that open debts are in and office funds out, each account's part as a sorted bar list with open debts as their own line, and the 12 month ends with their change. The person filter leaves wealth alone (it is the household's) and says so. Totals leave out opening balances, transfers and office funds and keep adjustments and loans (categories' "in reports" flag); other currencies at today's rate, noted under the page.

---

## 4. Open design points
