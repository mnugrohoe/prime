# 19. CATEGORIES: the target set, what each is for, keywords, and how to move the rows

**Status:** PROPOSAL (owner request 2026-12-07). Nothing is changed yet. The restructure runs later, while there are still few transactions (§6).
**Based on:** every production transaction (3,087 rows, Jun 2025 to Dec 2026, read only on 2026-12-07), the development copy, and the plans in [1 PRD](01-PRD.md), [4 DATABASE](04-DATABASE.md) and [10 FEATURE DEVELOPMENT](10-FEATURE-DEVELOPMENT.md).
**Related:** [18 REST API](18-REST-API.md) (the restructure can run through it) · the chatbot (PRD "Later": keyword dictionary first, AI only as a fallback)

---

## 1. Rules for the set
1. **One purpose per category.** The note in §2 says what goes in and, where people get it wrong, what does not.
2. **Categories stay flat** (PRD, Q C11). The *Group* column below is only for reading this table. A `group` field could be added later if reports need it.
3. **Events are analytics accounts, not categories.** Examples: a renovation, the birth, an aqiqah, a trip. The rows keep their normal category and get the event's analytics account. Prime already has 7 analytics accounts, with 79 rows tagged.
4. **Planned for what is coming:**
   - a child: Baby & Kids, Education, Household Staff;
   - the R3 fuel and maintenance logs: Fuel, Vehicle Service & Parts, Home Maintenance & Repairs;
   - the R3 vehicle presets (PKB tax, STNK, insurance): Vehicle Tax & Insurance;
   - R4 budgets: each category is something a budget can be set on.
5. **Names in English**, short and unique (the app's data is English; the screens translate, the names do not).
6. **Every category gets a note** (a new `remarks` field, §5) and **keywords** (§4) for the entry form and the chatbot.
7. **Archive, never delete** (owner, 2026-12-07). A category is active or archived (inactive). Archived ones keep their rows, bills and budgets and are not offered for new entries. There is no Delete in Settings or the API. A category the restructure empties is archived, not removed.

---

## 2. The target categories

### Expenses
| Group | Category | What it is for (becomes the note) | Not this | Comes from today |
|---|---|---|---|---|
| Food | **Groceries & Household** | Food to cook at home and daily household supplies: vegetables, fruit, rice, eggs, drinking water, soap, detergent, tissue. Supermarket and minimarket runs | Ready-to-eat food (Dining Out), baby supplies (Baby & Kids) | Groceries & Household Supplies; grocery rows of Food & Beverage (235 rows, 17.9M) |
| Food | **Dining Out** | Meals, snacks and drinks bought ready to eat: restaurants, warung, coffee, food delivery, jajan | Groceries | Food & Beverage (the rest) |
| Home | **Mortgage & Rent** | The monthly home payment: KPR installments, rent, kos, contract | Renovation, utilities | BTN/KPR and kos rows of House & Renovation (21 rows, 24.2M) |
| Home | **Utilities** | Electricity (PLN token or bill), water (PDAM), cooking gas, estate fees (IPL, security, garbage) | Internet and phone | Electricity; gas and water rows |
| Home | **Internet & Phone** | Home internet, phone credit and data packages | Streaming apps (Subscriptions) | Mobile & Internet |
| Home | **Household Staff** | Pay for people who work for the household: maid (ART), nanny or babysitter, their THR, a driver, gardener, laundry and ironing service, cleaning service | Daycare (Education) | new |
| Home | **Home Maintenance & Repairs** | Keeping the house and its appliances working: plumber, AC service, leaks, small repairs and their parts. The R3 maintenance log writes appliance services here | Big projects (Renovation), new appliances | parts of House & Renovation and Home Equipment |
| Home | **Renovation** | Building work and its materials: contractor terms, cement, tiles, paint for a renovation. Tag the project's analytics account | Repairs, furniture | House & Renovation (the rest) |
| Home | **Furniture & Appliances** | Things bought for the house: fridge, washing machine, stove, AC unit, fan, bed, table, kitchenware, home gadgets | Repairs, renovation materials | Home Equipment, Kitchen Equipment |
| Transport | **Fuel** ⚙ | Petrol and diesel for the household's vehicles. The R3 fuel log writes here | Ride-hailing, parking | fuel rows of Transportation/Travel (74 rows, 4.1M) |
| Transport | **Transport** | Getting around without your own fuel: Grab, Gojek, taxi, train, KRL/MRT, bus, parking, tolls | Fuel, trips away (Travel & Holidays) | Transportation/Travel (the rest) |
| Transport | **Vehicle Service & Parts** | Keeping vehicles running: service, oil, tyres, battery, spare parts, washing. The R3 maintenance log writes vehicle services here | Vehicle tax, installments | service rows of Transportation/Travel and of Service & Admin Fee |
| Transport | **Vehicle Tax & Insurance** | PKB tax, STNK and plate renewal, driving licence (SIM), vehicle insurance, traffic fines. Matches the R3 vehicle presets | Vehicle installments (Installments) | tax rows of Transportation/Travel |
| Family | **Baby & Kids** | Day-to-day needs of the children: diapers, formula, baby food (MPASI), clothes, toys, stroller, breast-pump supplies | School (Education), doctor (Health & Medical) | newborn rows of Fashion & Beauty and Home Equipment |
| Family | **Education** | Learning for anyone in the family: daycare, PAUD, TK, school fees (SPP, registration, re-registration), uniforms, school books and supplies, courses, tutoring, Quran lessons | Toys (Baby & Kids) | Book & Stationary |
| Family | **Family Support – Husband's Side** | Money given to the husband's parents and relatives | Gifts for an occasion (Gifts & Social), installments paid for them (Installments) | Husband's Family Support |
| Family | **Family Support – Wife's Side** | The same for the wife's side | as above | Wife's Family Support |
| Health | **Health & Medical** | Doctor, hospital, clinic, pharmacy, medicine, vitamins, lab tests, pregnancy check-ups, childbirth, immunisation. Tag the birth's analytics account | Insurance premiums | Health & Medicine |
| Health | **Insurance** | Health and life insurance premiums: BPJS Kesehatan, private health or life cover | Vehicle insurance | new |
| Personal | **Clothing & Accessories** | Clothes, shoes, bags, hijab, glasses, jewellery, watches | Baby clothes (Baby & Kids) | Fashion & Beauty |
| Personal | **Personal Care & Beauty** | Skincare, make-up, perfume, salon, barber, massage | Everyday soap and shampoo (Groceries & Household) | Fashion & Beauty |
| Personal | **Entertainment & Hobbies** | Concerts, cinema, games, hobby gear, fandom and merch, sport and gym | Streaming (Subscriptions) | Entertaiment |
| Personal | **Subscriptions** | Apps and services paid every month or year: Netflix, YouTube Premium, Spotify, iCloud, Google One | Internet, phone credit | streaming rows of Entertaiment (29 rows, 2.8M) |
| Personal | **Travel & Holidays** | Trips away from home: flights, trains and buses out of town, hotels, tours. Tag the trip's analytics account | Daily transport | ticket rows of Transportation/Travel |
| Giving | **Gifts & Social** | Gifts and social occasions for others: wedding and birth gifts, kondangan, tilik bayi, oleh-oleh, Lebaran money for others, treating others, the 7-month ceremony | Zakat and donations | Gift Given |
| Giving | **Charity & Religious** | Zakat, fidyah, infaq, sedekah, qurban, aqiqah, wakaf, honorarium for an ustadz, donations | Gifts | zakat rows of Gift Given (11 rows, 1.1M) |
| Finance | **Bank & Admin Fees** | Bank monthly fees, transfer fees, notification charges, card annual fees, late fees | Taxes | Service & Admin Fee (without vehicle service and PBB) |
| Finance | **Taxes & Documents** | Income tax, PBB, BPHTB, notary, ID cards, family card, birth certificate, passport, visa, stamps | Vehicle tax | Tax & Document; PBB and dukcapil rows |
| Finance | **Installments** | Paying for something bought on credit when the purchase itself was not entered: motorbike leasing (Adira, FIF), bank instalment loans, paylater | The house (Mortgage & Rent), personal loans tracked in Debts (Loan Expense) | installment rows of both Family Support categories (13 rows, 10.9M) |
| Finance | **Investment Loss** | A realised loss on an investment | | Investasi - Loss |
| Business | **Side Business Expense** | Costs of a side business: stock, ads, packing, platform fees | Household spending | Shop Expense (renamed) |
| Other | **Other Expense** | Only what fits nowhere else. Keep it under 2% of spending; if a kind repeats, give it a category | | new |

⚙ fixed: the app finds it by name (see §3).

### Income
| Category | What it is for (becomes the note) | Comes from today |
|---|---|---|
| **Salary** | Regular pay from an employer | Salary |
| **Bonus & Allowances** | THR, bonuses, incentives, allowances (birth, meals, overtime), back pay | bonus/THR rows of Other Income (4 rows, 14M); "tunjangan lahir" of Gift Received |
| **Side Income & Fees** | Pay for work outside the job: freelance, fees, commissions, honoraria | fee rows of Other Income |
| **Side Business Income** | Sales of the side business | Shop Income (renamed) |
| **Investment Income** | Interest, dividends, coupons and realised gains | Investasi - Gain; interest rows of Other Income |
| **Gifts Received** | Money given to the household: wedding and birth gifts, angpao | Gift Received |
| **Reimbursements** | Money paid back for something you paid first: office claims, trip advances and settlements, refunds from friends or shops. Not new income | reimbursement rows of Other Income |
| **Other Income** | Only what fits nowhere else: selling used things, dowry money moved in | Other Income (the rest) |

### Fixed: the app relies on them by name (unchanged)
| Category | What it is for |
|---|---|
| Opening Balance / Opening Balance Out | The money already in an account when it is added. Made by the account form. Not in reports |
| Adjustment In / Adjustment Out | The difference found by Reconcile. Made by Reconcile only. **4 production rows named "opening balance" (26.5M) sit in Adjustment In and move to Opening Balance** |
| Loan Income / Loan Expense | Repayments of a personal loan tracked in Debts (Hutang / Piutang): what is paid back or lent out (Q66) |
| Transfer In / Transfer Out | Moving money between your own accounts. Made by the transfer form |
| Office Income / Office Expense | Office or held funds: in account balances, not in wealth or reports (Q59) |
| Cancelled Income Transaction / Cancelled Expense Transaction | Legacy, 2 rows. Archive |

---

## 3. Two decisions for the code
1. **Fuel becomes the fixed category, not Transportation/Travel.**
   - Today `fixedCategories` (`features/categories/category.rules.ts`) protects `Transportation/Travel`, because the R3 fuel log writes there (Q55).
   - With fuel in its own category, the fuel log should write to **Fuel**, and Transportation/Travel can be renamed **Transport**.
   - R3 is not built, so this is a one-line change, made in the same step as the rename (the rename action refuses fixed names).
2. **The R3 maintenance log writes to two categories:** vehicles to **Vehicle Service & Parts**, appliances to **Home Maintenance & Repairs**. Record this in R3.

---

## 4. Keyword dictionary
How Prime matches today (`suggestCategory`):
- The description is lowercased and searched for each keyword **anywhere in the text**.
- **The longest keyword found wins.**
- Only the categories of the entry's type count: an expense never suggests an income category.

So:
- **Avoid short keywords that sit inside other words.**
  - "tri" is inside listrik and istri.
  - "oli" is inside poliklinik.
  - "ac" is inside macet and facial.
  - "art" is inside martabak.
  - "tol" is inside botol.
  - "ban" is inside bantal and bank.
  - "sim" is inside simpan.
  - "rs" is inside kursus.
  - "les" is inside sales.
  - "tas" is inside fasilitas.
  - "asi" is inside nasi.
  - "air" is inside airbnb.
  - "gas" is inside petugas.

  Each of these is written as a longer phrase below ("ganti oli", "bayar tol", "pompa asi").
- **Longer phrases beat short ones:** "adm btn" (bank fee) beats "btn" (mortgage), "token listrik" beats "listrik", "tiket konser" beats "tiket", "asuransi mobil" beats "asuransi".
- A category holds **at most 50 keywords** today (`categoryInputSchema`). The lists below keep to that. Raise the limit if the chatbot needs more.
- Owner-specific words (people, places) are marked *(own)*: they come from production rows.

| Category | Keywords |
|---|---|
| Groceries & Household | indomaret, alfamart, alfamidi, superindo, hypermart, lottemart, transmart, giant, hero, ranch market, farmers market, sayurbox, sayur box, segari, astro, happyfresh, hyfresh, belanja bulanan, belanja sayur, belanja dapur, sayur, buah, pasar, tukang sayur, sembako, beras, telur, minyak goreng, gula, bumbu, galon, air galon, aqua galon, le minerale, deterjen, sabun cuci, sunlight, rinso, so klin, molto, pewangi, tisu, tissue, sabun mandi, sikat gigi, odol, shampoo, plastik sampah |
| Dining Out | makan, makan siang, makan malam, sarapan, jajan, snack, gofood, grabfood, shopeefood, kopi, coffee, fore, kopken, kopi kenangan, janji jiwa, starbucks, chatime, mixue, haus, boba, es teh, gacoan, mcd, mcdonald, kfc, richeese, wingstop, phd, pizza, hokben, solaria, yoshinoya, bakso, mie ayam, sate, bubur, martabak, nasi padang, warteg, warung makan, penyet, steak, ramen, sushi, noodle, bukber, dimsum, roti, chadol, kebab |
| Mortgage & Rent | kpr, cicilan rumah, cicilan btn, angsuran rumah, btn, psb n21 *(own)*, kos, kost, kontrakan, sewa rumah, sewa kamar, bayar kontrakan |
| Utilities | listrik, token listrik, token pln, pln, tagihan listrik, pdam, air pdam, tagihan air, gas lpg, isi gas, tabung gas, elpiji, ipl, iuran rt, iuran keamanan, iuran sampah, iuran lingkungan, sampah |
| Internet & Phone | wifi, indihome, biznet, first media, myrepublic, iconnect, internet rumah, pulsa, paket data, kuota, telkomsel, tsel, indosat, im3, xl, axis, smartfren, by.u, pulsa tri, kartu tri |
| Household Staff | gaji art, gaji mbak, thr art, thr mbak, pembantu, asisten rumah tangga, infal, nanny, baby sitter, babysitter, suster anak, pengasuh, supir, sopir, tukang kebun, laundry, laundri, cuci gosok, jasa setrika, cleaning service |
| Home Maintenance & Repairs | tukang, servis ac, service ac, cuci ac, isi freon, ledeng, tukang ledeng, pipa, keran, kran, pompa air, perbaikan, benerin, bocor, sedot wc, sedot septic, saringan, paralon, pressure control, ganti lampu, bohlam |
| Renovation | renov, renovasi, termin renov, pelunasan renov, kontraktor, material, material bangunan, material listrik, semen, pasir bangunan, bata, keramik, granit, besi, baja ringan, kanopi, bikin tangga, cat tembok, beli cat |
| Furniture & Appliances | kulkas, mesin cuci, kompor, kompor listrik, ac split, unit ac, televisi, smart tv, kipas, rice cooker, magic com, blender, microwave, oven, setrika, vacuum, air purifier, dispenser, water heater, shower, lemari, kasur, sofa, meja, kursi, rak sepatu, rak buku, karpet, gorden, sprei, bantal, panci, wajan, piring, mangkok, gelas, sendok, alat makan, kotak storage, ikea, informa, ace hardware, smart switch, lampu, alat rumah tangga, digital scale |
| Fuel | bensin, isi bensin, pertamax, pertalite, shell, spbu, bbm, solar, dexlite, bp vario *(own)*, bp beat *(own)*, bensin beat *(own)*, bensin vario *(own)* |
| Transport | grab, grab car, grabbike, gojek, gocar, goride, gosend, maxim, indrive, ojek, ojol, taksi, bluebird, krl, mrt, lrt, transjakarta, busway, angkot, parkir, parkee, bayar tol, e-toll, etoll, top up etoll |
| Vehicle Service & Parts | servis motor, service motor, servis mobil, service mobil, servis vario *(own)*, service vario *(own)*, servis beat *(own)*, service beat *(own)*, bengkel, ahass, ganti oli, oli mesin, oli motor, ganti ban, ban motor, ban dalam, tambal ban, ganti aki, aki motor, spare part, sparepart, kampas rem, drive pulley, tune up, cuci motor, cuci mobil |
| Vehicle Tax & Insurance | pajak motor, pajak mobil, pajak vario *(own)*, pajak beat *(own)*, pkb, stnk, perpanjang stnk, samsat, ganti plat, plat nomor, perpanjang sim, bikin sim, asuransi mobil, asuransi motor, tilang |
| Baby & Kids | popok, diapers, pampers, mamypoko, merries, sweety, tisu basah, susu formula, sufor, mpasi, bubur bayi, perlengkapan bayi, perlengkapan newborn, baju bayi, baju anak, baju adek, mainan, stroller, car seat, gendongan, botol susu, dot bayi, pompa asi, kantong asi, pumping, bantal bumil, vit dedek *(own)* |
| Education | spp, uang sekolah, biaya sekolah, uang pangkal, daftar ulang, uang gedung, seragam, buku pelajaran, buku tulis, alat tulis, atk, stationery, gramedia, daycare, paud, playgroup, biaya tk, sekolah, les privat, biaya les, kursus, bimbel, tpa, mengaji, ngaji, buku, study tour |
| Family Support – Husband's Side | listrik pamutih *(own)*, riska *(own)* |
| Family Support – Wife's Side | ngasih ibu *(own)*, sangu alfan *(own)*, alfan *(own)* |
| Health & Medical | dokter, rumah sakit, kontrol rs, klinik, puskesmas, apotek, apotik, kimia farma, k24, obat, vitamin, kontrol, periksa, cek kandungan, kontrol hamil, usg, bidan, lahiran, persalinan, homecare, imunisasi, vaksin, lab, cek darah, gigi, dental, halodoc, alodokter, hermina, siloam, mitra keluarga |
| Insurance | bpjs, bpjs kesehatan, asuransi, premi, prudential, allianz, axa, manulife, sinarmas, aia |
| Clothing & Accessories | baju, kaos, celana, kemeja, rok, dress, jaket, sepatu, sandal, beli tas, hijab, kerudung, gamis, mukena, jam tangan, kacamata, optik, optic, perhiasan, anting, earring, cincin, kalung, helm, uniqlo, zara, h&m, erigo, zalora, celana bumil |
| Personal Care & Beauty | skincare, sabun muka, facial wash, serum, sunscreen, moisturizer, toner, makeup, make up, lipstik, parfum, salon, potong rambut, barber, cukur, creambath, pijat, spa, sociolla, soco, watsons, guardian |
| Entertainment & Hobbies | nonton, bioskop, xxi, cgv, cinepolis, konser, tiket konser, karaoke, game, steam, playstation, top up game, hobi, figure, merch, album, lightstick, lampu suju *(own)*, weverse, membership, gym, futsal, badminton, renang, sepeda, main |
| Subscriptions | netflix, youtube, youtube premium, youtube music, spotify, disney, vidio, prime video, viu, wetv, icloud, google one, google storage, chatgpt, canva, apple music, langganan |
| Travel & Holidays | tiket pesawat, pesawat, tiket kereta, kereta, kai, whoosh, redbus, bus malam, travel, hotel, penginapan, villa, airbnb, traveloka, tiket.com, agoda, liburan, wisata, tour, mudik |
| Gifts & Social | kado, hadiah, gift, kondangan, nikahan, amplop, angpao, angpau, thr, tilik bayi, jenguk, oleh-oleh, oleh oleh, hampers, parsel, traktir, 7 bulanan, tujuh bulanan, sumbangan, tuker uang, buat anaknya |
| Charity & Religious | zakat, zakat fitrah, zakat mal, fidyah, infaq, infak, sedekah, shodaqoh, wakaf, qurban, kurban, aqiqah, bisyaroh, donasi, kitabisa, masjid, sumbangan masjid, panti asuhan, yatim, baznas, dompet dhuafa, kotak amal |
| Bank & Admin Fees | adm, adm bca, adm btn, adm bri, adm mandiri, adm cimb, biaya admin, admin bank, admin fee, biaya transfer, fee tf, fee transfer, bi fast, trx notification charge, notifikasi, iuran tahunan, annual fee, biaya kartu, denda keterlambatan, bunga kartu kredit |
| Taxes & Documents | pajak, pph, spt, lapor spt, pbb, bphtb, notaris, dukcapil, ktp, kartu keluarga, akta, akta lahir, paspor, passport, visa, materai, legalisir, skck |
| Installments | cicilan, cicilan beat, cicilan motor, cicilan hp, cicilan bri, angsuran, angsuran motor, adira, fif, wom finance, leasing, kredivo, akulaku, spaylater, shopee paylater, gopaylater, home credit, kredit plus |
| Investment Loss | rugi, loss, cut loss, rugi saham, rugi reksadana |
| Side Business Expense | dropship, dropshipper, iklan shopee, saldo iklan, packing, kardus, bahan jualan, modal jualan, stok jualan, ongkir jualan |
| Other Expense | lain-lain, lainnya, misc |
| Loan Expense ⚙ | kasih pinjam, pinjamkan, pinjemin, powercash *(own)*, power cash *(own)* |
| Office Expense ⚙ | kantor, office, dinas, reimburse kantor |
| **Income** | |
| Salary | gaji, gaji bulanan, gaji awal, salary, payroll, penghasilan |
| Bonus & Allowances | thr, tambahan thr, bonus, insentif, incentive, tunjangan, tunjangan lahir, uang makan, uang lembur, lembur, rapel, jasa produksi |
| Side Income & Fees | fee, fee notaris, jasa, honor, honorarium, komisi, freelance, project, endorse, service fee, lapor spt |
| Side Business Income | penjualan, jualan, omzet, pencairan shopee, pencairan tokopedia |
| Investment Income | bunga, bunga deposito, interest, dividen, dividend, gain, profit, bibit, reksadana, saham, kupon, kupon ori, sukuk, sbn |
| Gifts Received | hadiah, kado, angpao, angpau, sumbangan, kondangan, buat adek |
| Reimbursements | reimburse, reimbursement, klaim, claim, refund, ganti uang, umpd, uang muka dinas, perjalanan dinas, deklarasi, pengembalian dana |
| Other Income | jual barang bekas, barang bekas, preloved, mahar, lain-lain |
| Loan Income ⚙ | balikin uang, bayar hutang, bayar utang, cicilan dari, pelunasan pinjaman, dayat *(own)* |

---

## 5. The notes field (`remarks`)
Categories get a `remarks` text field (at most 300 characters). It holds the text in the "What it is for" column, and the "Not this" column where people get it wrong. It changes:
- the `category` sheet column;
- the `data_category` column (a migration);
- the model and the schema (`categoryInputSchema`);
- Settings → Categories: the form, and the table on a computer as a second line under the name;
- the REST API (follows the schema by itself);
- the Excel import's Lists sheet.

The chatbot reads it to explain or pick a category.

---

## 6. The restructure (later, owner's go)
Run it on the development copy first, show the counts and the rows no rule placed, then production. Through the REST API or a script with a dry run by default (`--apply` to write).

1. **Code:** `remarks` on categories (§5), and Fuel as the fixed category (§3).
2. **Rename, where a category keeps all its rows** (renaming keeps the rows; the sheets follow by name, Q101):
   - Food & Beverage → Dining Out
   - Groceries & Household Supplies → Groceries & Household
   - House & Renovation → Renovation
   - Home Equipment → Furniture & Appliances
   - Mobile & Internet → Internet & Phone
   - Electricity → Utilities
   - Health & Medicine → Health & Medical
   - Entertaiment → Entertainment & Hobbies
   - Book & Stationary → Education
   - Gift Given → Gifts & Social
   - Gift Received → Gifts Received
   - Husband's / Wife's Family Support → Family Support – Husband's / Wife's Side
   - Service & Admin Fee → Bank & Admin Fees
   - Tax & Document → Taxes & Documents
   - Investasi - Gain → Investment Income
   - Investasi - Loss → Investment Loss
   - Shop Expense / Income → Side Business Expense / Income
   - Fashion & Beauty → Clothing & Accessories
   - Transportation/Travel → Transport (after §3)
3. **Add** the new ones:
   - Groceries split: none (grocery rows move into the renamed category)
   - Mortgage & Rent
   - Household Staff
   - Home Maintenance & Repairs
   - Fuel
   - Vehicle Service & Parts
   - Vehicle Tax & Insurance
   - Baby & Kids
   - Insurance
   - Personal Care & Beauty
   - Subscriptions
   - Travel & Holidays
   - Charity & Religious
   - Installments
   - Other Expense
   - Bonus & Allowances
   - Side Income & Fees
   - Reimbursements
4. **Move rows by description** (production counts on 2026-12-07; the keywords of §4 are the rules, longest match first):

| From | To | Rows | Amount |
|---|---|---|---|
| Dining Out (was Food & Beverage) | Groceries & Household | 235 | 17.9M |
| Renovation (was House & Renovation) | Mortgage & Rent | 21 | 24.2M |
| Renovation | Home Maintenance & Repairs, Furniture & Appliances | about 6 | about 8M |
| Transport (was Transportation/Travel) | Fuel | 74 | 4.1M |
| Transport | Vehicle Service & Parts, Vehicle Tax & Insurance | 11 | 4.1M |
| Transport | Travel & Holidays | 4 | 1.4M |
| Family Support (both sides) | Installments | 13 | 10.9M |
| Gifts & Social | Charity & Religious | 11 | 1.1M |
| Entertainment & Hobbies | Subscriptions | 29 | 2.8M |
| Clothing & Accessories | Personal Care & Beauty, Baby & Kids | about 12 | about 4M |
| Bank & Admin Fees | Vehicle Service & Parts, Taxes & Documents | 4 | 1.3M |
| Furniture & Appliances | Taxes & Documents ("dukcapil kk"), Baby & Kids ("pumping", "bantal bumil") | 3 | about 1.7M |
| Other Income | Bonus & Allowances, Reimbursements, Investment Income, Side Income & Fees | about 35 | about 20M |
| Gifts Received | Bonus & Allowances ("tunjangan lahir") | 1 | 6.0M |
| Adjustment In | Opening Balance ("opening balance") | 4 | 26.5M |

5. **Tag events** with analytics accounts: renovation terms, the birth (lahiran, kontrol hamil, homecare newborn), aqiqah, 7 bulanan.
6. **Keywords and notes** from §2 and §4 on every category; archive the two Cancelled categories and any category left empty (§1 rule 7).
7. **Check:**
   - every account balance is unchanged;
   - the totals per month are unchanged;
   - Other Expense is under 2%;
   - the list of rows that matched no rule is read by the owner.
