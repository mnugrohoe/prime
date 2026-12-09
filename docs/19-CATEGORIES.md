# 19. CATEGORIES: groups, what each category is for, keywords, and the restructure

**Status:** Built 2026-12-07 (owner request), v0.1.6. Applied on the development copy on 2026-12-07 and on production on 2026-12-08 (§6).
**Source of truth:** [`features/categories/category.plan.ts`](../features/categories/category.plan.ts). The tables below are generated from it; the keyword lists (about 750 words) live only there.
**Based on:** every production transaction (3,087 rows, Jun 2025 to Dec 2026, read only on 2026-12-07), the development copy, and the plans in [1 PRD](01-PRD.md), [4 DATABASE](04-DATABASE.md) and [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md).
**Related:** [18 REST API](18-REST-API.md) · the chatbot (PRD "Later": keyword dictionary first, AI only as a fallback)

---

## 1. Rules
1. **Groups, one level deep** (owner, 2026-12-07; replaces "categories are flat", Q C11). A category can sit under a parent of the same type. Reports and the Home card show each group's total with its categories under it.
   - A parent is top level. A category that has children cannot go under another one.
   - A **group** is a category with children. New entries never pick a group, only one of its children. Old rows on it keep it, and they show as "Not in a subcategory".
   - A fixed category is never a group.
   - Filtering transactions by a group finds the rows of its children too.
   - A budget can be set on a child or on the group. The group's budget on Home is its own budget plus its children's.
2. **One purpose per category.** Its note (`remarks`) says what goes in and, where people get it wrong, what does not.
3. **Archive, never delete** (owner, 2026-12-07). A category is either active or archived (inactive). An archived category keeps its rows, bills and budgets, but new entries can't pick it. A group is archived only after its children. Neither Settings nor the API can delete a category. When the restructure empties a category, it archives it.
4. **Events are analytics accounts, not categories.** Examples: a renovation, the birth, an aqiqah, a trip. The rows keep their normal category and get the event's analytics account.
5. **Ready for what is coming:**
   - the child: Baby & Kids, Education, Household Staff (maid, nanny);
   - the R3 fuel and maintenance logs: Fuel, Vehicle Service & Parts, Home Maintenance & Repairs;
   - the R3 vehicle presets: Vehicle Tax & Insurance;
   - R4 budgets: each category is something a budget can be set on.
6. **Names in English**, short and unique. The app's data is English: the screens translate, the names do not.
7. **Keywords** suggest the category from a description, in the entry form now and in the chatbot later:
   - each category has up to 100;
   - one keyword belongs to one category per type, so an expense and an income may share a word.

---

## 2. The target set
### Expenses
| Group | Category | What it is for (its note) | Takes over |
|---|---|---|---|
| **Food & Dining** | | Everything eaten or drunk: food cooked at home and food bought ready. | |
| | Groceries | Food to cook at home and daily household supplies: rice, vegetables, eggs, drinking water, soap, detergent, tissue. Supermarket, minimarket and market runs. Not ready-to-eat food (Dining Out) or baby supplies (Baby & Kids). | Groceries & Household Supplies |
| | Dining Out | Meals, snacks and drinks bought ready to eat: restaurants, warung, coffee, food delivery, jajan. Not groceries to cook at home. | Food & Beverage |
| **Home** | | The house: paying for it, running it, keeping it in shape, the people who help in it, and what is in it. | |
| | Mortgage & Rent | The monthly payment for the home: KPR installments, rent, a boarding room. Not renovation or utilities. | new |
| | Utilities | Electricity (PLN token or bill), water (PDAM), cooking gas, and estate fees (IPL, security, garbage). Not internet or phone. | Electricity |
| | Internet & Phone | Home internet, phone credit and data packages. Streaming apps go to Subscriptions. | Mobile & Internet |
| | Household Staff | Pay for people who work for the household: the maid (ART) and her THR, a nanny or babysitter, a driver, a gardener, laundry and ironing, cleaning service. Daycare goes to Education. | new |
| | Home Maintenance & Repairs | Keeping the house and its appliances working: a plumber, AC service, leaks, small repairs and their parts. The maintenance log writes appliance services here. Big building work goes to Renovation. | new |
| | Renovation | Building work and its materials: contractor terms, cement, tiles, paint for a renovation. Tag the project's analytics account. Small repairs go to Home Maintenance & Repairs. | House & Renovation |
| | Furniture & Appliances | Things bought for the house: fridge, washing machine, stove, AC unit, fan, bed, table, kitchenware, lamps, home gadgets. Repairs go to Home Maintenance & Repairs. | Home Equipment, Kitchen Equipment |
| **Transportation** | | Getting around: the household's own vehicles and paid rides. | |
| | Fuel ⚙ | Petrol and diesel for the household's vehicles. The fuel log writes here. Ride-hailing and parking go elsewhere in Transportation. | new |
| | Parking & Tolls | Parking, toll roads and e-toll top-ups for the household's vehicles. | new |
| | Ride-hailing & Transit | Getting around without your own vehicle: Grab, Gojek, taxi, train, KRL and MRT, bus, angkot, sending parcels by courier. Trips out of town go to Travel & Holidays. | Transportation/Travel |
| | Vehicle Service & Parts | Keeping vehicles running: service, oil, tyres, battery, spare parts, washing. The maintenance log writes vehicle services here. Tax and insurance have their own category. | new |
| | Vehicle Tax & Insurance | PKB tax, STNK and plate renewal, the driving licence (SIM), vehicle insurance, traffic fines. Vehicle installments go to Installments. | new |
| **Family & Kids** | | The children's needs and schooling, and money for the wider family. | |
| | Baby & Kids | Day-to-day needs of the children: diapers, formula, baby food, clothes, toys, stroller, breast-pump supplies. School goes to Education, the doctor to Medical & Pharmacy. | new |
| | Education | Learning for anyone in the family: daycare, PAUD, kindergarten, school fees (SPP, registration), uniforms, books and stationery, courses, tutoring, Quran lessons. | Book & Stationary |
| | Husband's Family Support | Money given to the husband's parents and relatives. Gifts for an occasion go to Gifts & Social, installments paid for them to Installments. | itself |
| | Wife's Family Support | Money given to the wife's parents and relatives. Gifts for an occasion go to Gifts & Social, installments paid for them to Installments. | itself |
| **Health** | | Staying well: medical care and health or life cover. | |
| | Medical & Pharmacy | Doctor, hospital, clinic, pharmacy, medicine, vitamins, lab tests, pregnancy check-ups, childbirth, immunisation. Tag the birth's analytics account. Premiums go to Health & Life Insurance. | Health & Medicine |
| | Health & Life Insurance | Health and life insurance premiums: BPJS Kesehatan, private health or life cover. Vehicle insurance goes to Vehicle Tax & Insurance. | new |
| **Lifestyle** | | Personal spending: what you wear, how you look, what you enjoy, apps you subscribe to, and trips. | |
| | Clothing & Accessories | Clothes, shoes, bags, hijab, glasses, jewellery, watches. Baby clothes go to Baby & Kids, skincare to Personal Care & Beauty. | Fashion & Beauty |
| | Personal Care & Beauty | Skincare, make-up, perfume, salon, barber, massage. Everyday soap and shampoo go to Groceries. | new |
| | Entertainment & Hobbies | Going out and hobbies: cinema, concerts, games, hobby gear, fandom and merch, sport and gym. Monthly apps go to Subscriptions. | Entertaiment |
| | Subscriptions | Apps and services paid every month or year: Netflix, YouTube Premium, Spotify, iCloud, Google One. Internet and phone credit go to Internet & Phone. | new |
| | Travel & Holidays | Trips away from home: flights, trains and buses out of town, hotels, tours, going home for Lebaran. Tag the trip's analytics account. Daily rides go to Ride-hailing & Transit. | new |
| **Giving** | | Money given to people outside the family support: gifts, social occasions, charity and religious giving. | |
| | Gifts & Social | Gifts and social occasions for others: wedding and birth gifts, kondangan, visiting a new baby, oleh-oleh, Lebaran money for others, treating others. Zakat and donations go to Charity & Religious. | Gift Given |
| | Charity & Religious | Zakat, fidyah, infaq, sedekah, qurban, aqiqah, wakaf, an honorarium for an ustadz, donations. | new |
| **Finance** | | The cost of money: bank fees, taxes and documents, installments and investment losses. | |
| | Bank & Admin Fees | Bank monthly fees, transfer fees, notification charges, card annual fees, late fees and card interest. Taxes go to Taxes & Documents. | Service & Admin Fee |
| | Taxes & Documents | Income tax, property tax (PBB, BPHTB), notary, ID card, family card, birth certificate, passport, visa, police record. Vehicle tax goes to Vehicle Tax & Insurance. | Tax & Document |
| | Installments | Paying off something bought on credit when the purchase itself was not entered: motorbike leasing, bank installment loans, paylater. The house goes to Mortgage & Rent, personal loans tracked in Debts to Loan Expense. | new |
| | Investment Loss | A realised loss on an investment. | Investasi - Loss |
| (none) | Side Business Expense | Costs of a side business: stock, ads, packing, platform fees. Household spending stays in its own category. | Shop Expense |
| (none) | Other Expense | Only what fits nowhere else. Keep it small: when a kind of spending repeats, give it a category. | new |

### Income (no groups)
| Category | What it is for (its note) | Takes over |
|---|---|---|
| Salary | Regular pay from an employer. | itself |
| Bonus & Allowances | THR, bonuses, incentives, allowances (birth, meals, overtime), back pay. | new |
| Side Income & Fees | Pay for work outside the job: freelance, fees, commissions, honoraria. | new |
| Side Business Income | Sales of the side business. | Shop Income |
| Investment Income | Interest, dividends, coupons and realised gains. | Investasi - Gain |
| Gifts Received | Money given to the household: wedding and birth gifts, angpao. | Gift Received |
| Reimbursements | Money paid back for something paid first: office claims, trip advances and settlements, refunds from friends or shops. Not new income. | new |
| Other Income | Only what fits nowhere else: selling used things, dowry money moved in. | itself |

### Fixed: the app finds them by name (⚙)
| Category | Its note |
|---|---|
| Opening Balance | The money already in an account when it is added. Made by the account form. Not in reports. |
| Opening Balance Out | A negative starting balance, such as a credit card that already owes. Made by the account form. Not in reports. |
| Adjustment In | A difference found by Reconcile that adds money. Made by Reconcile only. |
| Adjustment Out | A difference found by Reconcile that takes money away. Made by Reconcile only. |
| Loan Income | A personal loan tracked in Debts: money paid back to you, or money you borrow. |
| Loan Expense | A personal loan tracked in Debts: money you lend, or your repayment. |
| Transfer In | Money arriving from another of your own accounts. Made by the transfer form. |
| Transfer Out | Money leaving for another of your own accounts. Made by the transfer form. |
| Office Income | Office or held money coming in: in account balances, not in wealth or reports. |
| Office Expense | Office or held money going out: in account balances, not in wealth or reports. |
| Fuel | See Transportation above |

Archived: Cancelled Income Transaction, Cancelled Expense Transaction.

### Move rules
| Rows of | May move to | Whole words that also count |
|---|---|---|
| Dining Out | Groceries, Baby & Kids |  |
| Groceries | Baby & Kids, Utilities, Home Maintenance & Repairs | Utilities: gas |
| Renovation | Mortgage & Rent, Home Maintenance & Repairs, Furniture & Appliances, Utilities | Mortgage & Rent: kos |
| Utilities | Internet & Phone |  |
| Internet & Phone | Subscriptions |  |
| Ride-hailing & Transit | Fuel, Parking & Tolls, Vehicle Service & Parts, Vehicle Tax & Insurance, Travel & Holidays | Parking & Tolls: tol, toll; Vehicle Service & Parts: oli, ban, aki, servis, service; Travel & Holidays: kai, kereta, tiket |
| Husband's Family Support | Installments |  |
| Wife's Family Support | Installments |  |
| Gifts & Social | Charity & Religious |  |
| Entertainment & Hobbies | Subscriptions, Travel & Holidays |  |
| Clothing & Accessories | Personal Care & Beauty, Baby & Kids |  |
| Medical & Pharmacy | Health & Life Insurance, Baby & Kids |  |
| Bank & Admin Fees | Vehicle Service & Parts, Vehicle Tax & Insurance, Taxes & Documents, Installments | Vehicle Service & Parts: servis, service, oli |
| Furniture & Appliances | Taxes & Documents, Baby & Kids, Home Maintenance & Repairs, Renovation, Utilities | Utilities: keamanan |
| Other Income | Bonus & Allowances, Reimbursements, Investment Income, Side Income & Fees, Salary |  |
| Gifts Received | Bonus & Allowances | Bonus & Allowances: tunjangan lahir |
| Adjustment In | Opening Balance | Opening Balance: opening balance, saldo awal |

---

## 3. Decisions in the code
1. **Fuel is the fixed category, not Transportation/Travel** (`fixedCategories`, `features/categories/category.rules.ts`). The R3 fuel log writes to Fuel. The old Transportation/Travel became Ride-hailing & Transit, an ordinary category.
2. **The R3 maintenance log writes to two categories:** vehicles go to Vehicle Service & Parts, appliances to Home Maintenance & Repairs.
3. **The columns** ([4 DATABASE](04-DATABASE.md) §3, migration 0017):
   - `parent` is the parent's name, picked from a dropdown like every link (Q101);
   - `parent_app_id` is the id, looked up from `parent` (a formula in the spreadsheet);
   - `remarks` holds the note, at most 300 characters.

   Renaming a group rewrites the `parent` cell of its children.

---

## 4. Keywords
They are in `category.plan.ts`, about 750 words. How Prime matches (`suggestCategory`):
- the description is lowercased and searched for each keyword **anywhere in the text**;
- **the longest keyword found wins**;
- only active categories of the entry's type count, and never a group.
- **When no keyword matches, the learned words count** (owner 2026-12-09). Every night the midnight job reads all entries and keeps each word of a description (three letters or more, not only digits) that is on at least 3 entries with at least 80 % of them in one active category; words already in the list are left to it. They are kept in `app_settings.category_learned`, never in the `category_keyword` tab, and worked out again each night, so they follow the household's habits. Among learned words, the one on the most entries wins (`features/categories/category.rules.ts`, `learnKeywords`).

So **a short word that sits inside other words is written as a longer phrase:**
- "tri" is inside listrik and istri, so the list has "pulsa tri";
- "oli" is inside poliklinik, so "ganti oli";
- "tol" is inside botol, so "bayar tol";
- "kos" is inside ongkos, so "bayar kos" and "kost";
- "kai" is inside pakai, so "kereta api";
- "main" is inside maintenance and "bata" inside batal, so neither is used;
- "spa" is inside spare part, so "pijat" and "massage".

**Longer phrases beat short ones:**
- "adm btn" (a bank fee) beats "btn" (the mortgage);
- "adm cicilan" (a fee) beats "cicilan" (an installment);
- "kompor listrik" (an appliance) beats "listrik" (a utility).

Words from this household's own entries (people, places, the vehicles Beat and Vario) are marked "own" in the file.

---

## 5. The notes
Every category has a note, shown in:
- Settings → Categories (a second line under the name; the form's "What it is for");
- the REST API (`remarks`).

The chatbot reads it to explain or pick a category.

---

## 6. The restructure: `pnpm categories:restructure`
`scripts/categories-restructure.mts` brings a database to the plan. It is a dry run unless `--apply` is given, and it can run again at any time: what is already done is left alone.
1. **Renames** an old category the plan takes over (`from`). Its rows, budgets, bills and keywords follow by name.
2. **Merges** a second old category into the same target: its rows, budgets and bills move, then it is archived (Kitchen Equipment into Furniture & Appliances).
3. **Adds** the groups and the missing categories.
4. **Sets** each category's group and note, and **adds** its keywords. A keyword the plan gives to another category of the same type leaves the old one. Keywords people added themselves stay.
5. **Moves rows** by the move rules (§2). For each row of the source:
   - the longest keyword in the description wins;
   - the source's own keywords compete too, and a tie stays;
   - so "Es buah" stays in Dining Out while "Belanja sayur" goes to Groceries.
6. **Archives** what the plan retires.
7. **Checks** that every type still has the same number of rows and the same total, before writing and again after. The dry run stops if they would change.
8. **Copies** the changes to the spreadsheets (the queue, `lib/sheet-sync.ts`).

The dry run prints every change with sample descriptions, and the most frequent descriptions that stayed in each source. Read those for misses, add a keyword to the plan, and run it again.

**Order for a database** (development first, then production after a `master` push):
1. `pnpm db:migrate` (migration 0017, now inside `prisma/migrations/0000_baseline`);
2. `pnpm sheets:setup` then `pnpm sheets:setup --yes` (adds `parent`, `remarks`, `parent_app_id` to the `category` Table);
3. `pnpm categories:restructure`, read it, then `--apply`.

For production, run each with `--env-file=.env.production`; the script's header has the full command.

**Development copy, 2026-12-07** (1,955 rows):
- 19 renames, 1 merge, 26 added, 3 archived, 748 keywords;
- 392 rows moved, the largest: 135 Dining Out → Groceries, 73 → Fuel, 42 → Parking & Tolls, 26 → Subscriptions, 12 → Mortgage & Rent;
- rows and totals per type unchanged;
- a second run changes nothing.

**Production, 2026-12-08** (v0.1.6; 3,087 rows):
- 19 renames, 1 merge, 26 added, 3 archived, 771 keywords;
- 640 rows moved, the largest: 213 Dining Out → Groceries, 115 → Fuel (with "Mobil", a fuel station, owner), 69 → Parking & Tolls, 37 → Subscriptions, 18 → Mortgage & Rent;
- rows and totals per type unchanged.

Owner answers on the unclear rows (2026-12-08):
- e-wallet top-ups stay where they are (GoPay and OVO are not accounts in Prime);
- pengajian funds and jimpitan go to Charity & Religious;
- "Shopee/Tokopedia (need confirm)" stays in Groceries;
- "Cicilan BRI + Wifi Rumah" stays in Installments.

**What went wrong, and the fix.** The apply ran at midnight WIB, while the midnight job was syncing. One rename was still queued for the spreadsheet, and the job's pull brought the old names back:
- 427 transactions and 10 bills, in 12 renamed categories;
- the rows had no category id, but the totals were unchanged.

They were repaired the same night through the models: the new names, newer `updated_at`, and saves queued for the spreadsheet. Cause: a rename in Supabase keeps each row's `updated_at`, so a pull before the rename reaches the spreadsheet takes the old name for a hand edit. The pull now skips a tab while a rename that touches it is queued (`renamePending`, `lib/sheet-sync.rules.ts`); it reaches production with the next `master` push. **Until then, do not run the restructure near midnight WIB (17:00 UTC).**

## 7. Icons (owner, 2026-12-10)

Each category stores a lucide icon name (`icon`, migration 0004), any of lucide's, picked in the category form by searching them all; `features/categories/category.icons.ts` holds the suggested set and the search words. "Use the default" clears it; an empty icon shows the default for the name (the table there gives every category in §2 one), else one for its type. `pnpm categories:icons [--apply]` writes the defaults into the categories that have none and leaves a chosen icon alone; development ran it on 2026-12-10 (62 categories). Production needs migration 0004, `sheets:setup --yes` and the script, on the owner's go-ahead.
