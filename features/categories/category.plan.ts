import type { TransactionType } from "@/lib/domain";

// The target category set (owner, 2026-12-07; docs/19-CATEGORIES.md): groups, their categories, what each
// is for, its keywords, the old names it takes over, and the rules that move existing rows by their
// description. `pnpm categories:restructure` brings a database to this set and can run again at any time:
// what is already done is left alone. Pure data, no server code.
//
// Keywords are matched anywhere in the lowercased description and the longest one wins (suggestCategory),
// so a short word that sits inside other words is written as a longer phrase ("ganti oli", not "oli").
// Words marked "own" come from this household's own entries.

export interface PlanCategory {
  name: string;
  type: TransactionType;
  /** The group it sits under (a `PlanGroup` name), or none. */
  parent?: string;
  /** What it is for, and where people get it wrong (at most 300 characters). */
  remarks: string;
  keywords: string[];
  /**
   * Old names it takes over. The first that exists is renamed (its rows keep it); any other that exists is
   * merged: its rows move here and it is archived.
   */
  from?: string[];
}

export interface PlanGroup {
  name: string;
  type: TransactionType;
  remarks: string;
}

export interface MoveRule {
  /** The category whose rows are looked at (its name after the renames). */
  from: string;
  /**
   * Where a row may go. The source's own keywords compete too: the longest keyword in the description
   * wins, and a tie stays.
   */
  to: string[];
  /** Words that move rows but are not offered in the entry form, matched as whole words ("tol", not "botol"). */
  extra?: Record<string, string[]>;
}

export const planGroups: PlanGroup[] = [
  { name: "Food & Dining", type: "EXPENSE", remarks: "Everything eaten or drunk: food cooked at home and food bought ready." },
  { name: "Home", type: "EXPENSE", remarks: "The house: paying for it, running it, keeping it in shape, the people who help in it, and what is in it." },
  { name: "Transportation", type: "EXPENSE", remarks: "Getting around: the household's own vehicles and paid rides." },
  { name: "Family & Kids", type: "EXPENSE", remarks: "The children's needs and schooling, and money for the wider family." },
  { name: "Health", type: "EXPENSE", remarks: "Staying well: medical care and health or life cover." },
  { name: "Lifestyle", type: "EXPENSE", remarks: "Personal spending: what you wear, how you look, what you enjoy, apps you subscribe to, and trips." },
  { name: "Giving", type: "EXPENSE", remarks: "Money given to people outside the family support: gifts, social occasions, charity and religious giving." },
  { name: "Finance", type: "EXPENSE", remarks: "The cost of money: bank fees, taxes and documents, installments and investment losses." },
];

export const planCategories: PlanCategory[] = [
  /* ------------------------------ Food & Dining ------------------------------ */
  {
    name: "Groceries",
    type: "EXPENSE",
    parent: "Food & Dining",
    from: ["Groceries & Household Supplies"],
    remarks:
      "Food to cook at home and daily household supplies: rice, vegetables, eggs, drinking water, soap, detergent, tissue. Supermarket, minimarket and market runs. Not ready-to-eat food (Dining Out) or baby supplies (Baby & Kids).",
    keywords: [
      "indomaret", "alfamart", "alfamidi", "superindo", "hypermart", "lottemart", "transmart", "ranch market", "farmers market",
      "sayurbox", "segari", "astro", "happyfresh", "belanja bulanan", "belanja sayur", "belanja dapur", "belanja pasar", "tukang sayur",
      "sayur", "buah", "pasar", "sembako", "beras", "telur", "minyak goreng", "gula", "bumbu", "galon", "air galon", "le minerale",
      "deterjen", "sabun cuci", "rinso", "molto", "pewangi", "tisu", "tissue", "sabun mandi", "sikat gigi", "shampoo", "plastik sampah",
      "daging", "ayam potong", "ikan", "susu uht", "frozen food", "hyfresh",
    ],
  },
  {
    name: "Dining Out",
    type: "EXPENSE",
    parent: "Food & Dining",
    from: ["Food & Beverage"],
    remarks: "Meals, snacks and drinks bought ready to eat: restaurants, warung, coffee, food delivery, jajan. Not groceries to cook at home.",
    keywords: [
      "makan", "makan siang", "makan malam", "sarapan", "jajan", "snack", "gofood", "grabfood", "shopeefood", "kopi", "coffee",
      "kopi kenangan", "janji jiwa", "starbucks", "chatime", "mixue", "boba", "es teh", "gacoan", "mcd", "mcdonald", "kfc", "richeese",
      "wingstop", "pizza", "hokben", "solaria", "yoshinoya", "bakso", "mie ayam", "sate", "bubur ayam", "martabak", "nasi padang",
      "warteg", "warung makan", "penyet", "steak", "ramen", "sushi", "bukber", "dimsum", "roti", "kebab", "seblak", "gorengan", "es buah", "jus", "naspad", "cilok", "batagor", "restoran", "resto", "jajan indomaret", "jajan alfamart",
    ],
  },

  /* ------------------------------ Home ------------------------------ */
  {
    name: "Mortgage & Rent",
    type: "EXPENSE",
    parent: "Home",
    remarks: "The monthly payment for the home: KPR installments, rent, a boarding room. Not renovation or utilities.",
    keywords: ["kpr", "cicilan rumah", "cicilan btn", "angsuran rumah", "angsuran kpr", "btn", "psb n21", "kost", "bayar kos", "uang kos", "kontrakan", "sewa rumah", "sewa kamar"],
  },
  {
    name: "Utilities",
    type: "EXPENSE",
    parent: "Home",
    from: ["Electricity"],
    remarks: "Electricity (PLN token or bill), water (PDAM), cooking gas, and estate fees (IPL, security, garbage). Not internet or phone.",
    keywords: [
      "listrik", "token listrik", "token pln", "pln", "tagihan listrik", "pdam", "air pdam", "tagihan air", "gas lpg", "isi gas",
      "tabung gas", "elpiji", "ipl", "iuran rt", "iuran keamanan", "iuran sampah", "iuran lingkungan", "sampah",
    ],
  },
  {
    name: "Internet & Phone",
    type: "EXPENSE",
    parent: "Home",
    from: ["Mobile & Internet"],
    remarks: "Home internet, phone credit and data packages. Streaming apps go to Subscriptions.",
    keywords: [
      "wifi", "indihome", "biznet", "first media", "myrepublic", "iconnect", "internet rumah", "pulsa", "paket data", "kuota",
      "telkomsel", "tsel", "indosat", "im3", "smartfren", "by.u", "pulsa tri", "kartu tri", "paket internet",
    ],
  },
  {
    name: "Household Staff",
    type: "EXPENSE",
    parent: "Home",
    remarks:
      "Pay for people who work for the household: the maid (ART) and her THR, a nanny or babysitter, a driver, a gardener, laundry and ironing, cleaning service. Daycare goes to Education.",
    keywords: [
      "gaji art", "gaji mbak", "thr art", "thr mbak", "pembantu", "asisten rumah tangga", "infal", "nanny", "baby sitter", "babysitter",
      "suster anak", "pengasuh", "supir", "sopir", "tukang kebun", "laundry", "laundri", "cuci gosok", "jasa setrika", "cleaning service",
    ],
  },
  {
    name: "Home Maintenance & Repairs",
    type: "EXPENSE",
    parent: "Home",
    remarks:
      "Keeping the house and its appliances working: a plumber, AC service, leaks, small repairs and their parts. The maintenance log writes appliance services here. Big building work goes to Renovation.",
    keywords: [
      "tukang", "servis ac", "service ac", "cuci ac", "isi freon", "tukang ledeng", "ledeng", "pipa", "keran", "kran", "pompa air",
      "perbaikan", "benerin", "bocor", "sedot wc", "sedot septic", "paralon", "pressure control", "ganti lampu", "bohlam", "servis kulkas",
      "servis mesin cuci", "toren", "saklar", "pipa listrik", "kabel listrik",
    ],
  },
  {
    name: "Renovation",
    type: "EXPENSE",
    parent: "Home",
    from: ["House & Renovation"],
    remarks: "Building work and its materials: contractor terms, cement, tiles, paint for a renovation. Tag the project's analytics account. Small repairs go to Home Maintenance & Repairs.",
    keywords: [
      "renov", "renovasi", "termin renov", "pelunasan renov", "kontraktor", "material bangunan", "material listrik", "semen",
      "pasir bangunan", "batu bata", "bata ringan", "keramik", "granit", "besi", "baja ringan", "kanopi", "bikin tangga", "cat tembok", "beli cat",
    ],
  },
  {
    name: "Furniture & Appliances",
    type: "EXPENSE",
    parent: "Home",
    from: ["Home Equipment", "Kitchen Equipment"],
    remarks: "Things bought for the house: fridge, washing machine, stove, AC unit, fan, bed, table, kitchenware, lamps, home gadgets. Repairs go to Home Maintenance & Repairs.",
    keywords: [
      "kulkas", "mesin cuci", "kompor", "kompor listrik", "teko listrik", "ac split", "unit ac", "televisi", "smart tv", "kipas", "rice cooker", "magic com", "blender",
      "microwave", "oven", "setrika", "vacuum", "air purifier", "dispenser", "water heater", "shower", "lemari", "kasur", "sofa", "meja",
      "kursi", "rak sepatu", "rak buku", "karpet", "gorden", "sprei", "bantal", "panci", "wajan", "piring", "mangkok", "gelas", "sendok",
      "alat makan", "kotak storage", "ikea", "informa", "ace hardware", "smart switch", "lampu", "alat rumah tangga", "digital scale",
    ],
  },

  /* ------------------------------ Transportation ------------------------------ */
  {
    name: "Fuel",
    type: "EXPENSE",
    parent: "Transportation",
    remarks: "Petrol and diesel for the household's vehicles. The fuel log writes here. Ride-hailing and parking go elsewhere in Transportation.",
    keywords: ["bensin", "isi bensin", "pertamax", "pertalite", "pertamina", "shell", "spbu", "bbm", "solar", "dexlite", "bp vario", "bp beat", "bensin beat", "bensin vario", "mobil vario", "mobil beat", "exxonmobil"],
  },
  {
    name: "Parking & Tolls",
    type: "EXPENSE",
    parent: "Transportation",
    remarks: "Parking, toll roads and e-toll top-ups for the household's vehicles.",
    keywords: ["parkir", "parkee", "bayar tol", "biaya tol", "e-toll", "etoll", "top up etoll", "e-money", "flazz", "brizzi"],
  },
  {
    name: "Ride-hailing & Transit",
    type: "EXPENSE",
    parent: "Transportation",
    from: ["Transportation/Travel"],
    remarks: "Getting around without your own vehicle: Grab, Gojek, taxi, train, KRL and MRT, bus, angkot, sending parcels by courier. Trips out of town go to Travel & Holidays.",
    keywords: [
      "grab", "grabcar", "grabbike", "gojek", "gocar", "goride", "gosend", "maxim", "indrive", "ojek", "ojol", "taksi", "bluebird",
      "krl", "mrt", "lrt", "transjakarta", "busway", "angkot", "commuter",
    ],
  },
  {
    name: "Vehicle Service & Parts",
    type: "EXPENSE",
    parent: "Transportation",
    remarks: "Keeping vehicles running: service, oil, tyres, battery, spare parts, washing. The maintenance log writes vehicle services here. Tax and insurance have their own category.",
    keywords: [
      "servis motor", "service motor", "servis mobil", "service mobil", "servis vario", "service vario", "servis beat", "service beat",
      "bengkel", "ahass", "ganti oli", "oli mesin", "oli motor", "ganti ban", "ban motor", "ban dalam", "tambal ban", "ganti aki",
      "aki motor", "spare part", "sparepart", "kampas rem", "drive pulley", "tune up", "cuci motor", "cuci mobil", "isi angin",
    ],
  },
  {
    name: "Vehicle Tax & Insurance",
    type: "EXPENSE",
    parent: "Transportation",
    remarks: "PKB tax, STNK and plate renewal, the driving licence (SIM), vehicle insurance, traffic fines. Vehicle installments go to Installments.",
    keywords: [
      "pajak motor", "pajak mobil", "pajak vario", "pajak beat", "pkb", "stnk", "perpanjang stnk", "samsat", "ganti plat", "plat nomor",
      "perpanjang sim", "bikin sim", "asuransi mobil", "asuransi motor", "tilang",
    ],
  },

  /* ------------------------------ Family & Kids ------------------------------ */
  {
    name: "Baby & Kids",
    type: "EXPENSE",
    parent: "Family & Kids",
    remarks: "Day-to-day needs of the children: diapers, formula, baby food, clothes, toys, stroller, breast-pump supplies. School goes to Education, the doctor to Medical & Pharmacy.",
    keywords: [
      "popok", "diapers", "pampers", "mamypoko", "merries", "sweety", "tisu basah", "susu formula", "sufor", "mpasi", "bubur bayi",
      "perlengkapan bayi", "perlengkapan newborn", "baju bayi", "baju anak", "baju adek", "mainan", "stroller", "kereta bayi", "car seat",
      "gendongan", "botol susu", "dot bayi", "pompa asi", "kantong asi", "pumping", "bantal bumil", "vit dedek", "minyak telon", "bedak bayi",
    ],
  },
  {
    name: "Education",
    type: "EXPENSE",
    parent: "Family & Kids",
    from: ["Book & Stationary"],
    remarks: "Learning for anyone in the family: daycare, PAUD, kindergarten, school fees (SPP, registration), uniforms, books and stationery, courses, tutoring, Quran lessons.",
    keywords: [
      "spp", "uang sekolah", "biaya sekolah", "uang pangkal", "daftar ulang", "uang gedung", "seragam", "buku pelajaran", "buku tulis",
      "alat tulis", "atk", "stationery", "gramedia", "daycare", "paud", "playgroup", "biaya tk", "sekolah", "les privat", "biaya les",
      "kursus", "bimbel", "mengaji", "ngaji", "buku", "study tour", "kuliah", "ukt",
    ],
  },
  {
    name: "Husband's Family Support",
    type: "EXPENSE",
    parent: "Family & Kids",
    from: ["Husband's Family Support"],
    remarks: "Money given to the husband's parents and relatives. Gifts for an occasion go to Gifts & Social, installments paid for them to Installments.",
    keywords: ["listrik pamutih", "riska"],
  },
  {
    name: "Wife's Family Support",
    type: "EXPENSE",
    parent: "Family & Kids",
    from: ["Wife's Family Support"],
    remarks: "Money given to the wife's parents and relatives. Gifts for an occasion go to Gifts & Social, installments paid for them to Installments.",
    keywords: ["ngasih ibu", "sangu alfan", "alfan"],
  },

  /* ------------------------------ Health ------------------------------ */
  {
    name: "Medical & Pharmacy",
    type: "EXPENSE",
    parent: "Health",
    from: ["Health & Medicine"],
    remarks: "Doctor, hospital, clinic, pharmacy, medicine, vitamins, lab tests, pregnancy check-ups, childbirth, immunisation. Tag the birth's analytics account. Premiums go to Health & Life Insurance.",
    keywords: [
      "dokter", "rumah sakit", "kontrol rs", "klinik", "puskesmas", "apotek", "apotik", "kimia farma", "k24", "obat", "vitamin",
      "kontrol", "periksa", "cek kandungan", "kontrol hamil", "usg", "bidan", "lahiran", "persalinan", "homecare", "imunisasi", "vaksin",
      "cek lab", "laboratorium", "cek darah", "dokter gigi", "dental", "halodoc", "alodokter", "hermina", "siloam", "mitra keluarga",
    ],
  },
  {
    name: "Health & Life Insurance",
    type: "EXPENSE",
    parent: "Health",
    remarks: "Health and life insurance premiums: BPJS Kesehatan, private health or life cover. Vehicle insurance goes to Vehicle Tax & Insurance.",
    keywords: ["bpjs", "bpjs kesehatan", "asuransi", "asuransi kesehatan", "asuransi jiwa", "premi", "prudential", "allianz", "manulife", "sinarmas", "axa"],
  },

  /* ------------------------------ Lifestyle ------------------------------ */
  {
    name: "Clothing & Accessories",
    type: "EXPENSE",
    parent: "Lifestyle",
    from: ["Fashion & Beauty"],
    remarks: "Clothes, shoes, bags, hijab, glasses, jewellery, watches. Baby clothes go to Baby & Kids, skincare to Personal Care & Beauty.",
    keywords: [
      "baju", "kaos", "celana", "kemeja", "rok", "dress", "jaket", "sepatu", "sandal", "beli tas", "hijab", "kerudung", "gamis",
      "mukena", "jam tangan", "kacamata", "optik", "perhiasan", "anting", "earring", "cincin", "kalung", "helm", "uniqlo", "zara",
      "erigo", "zalora", "celana bumil", "baju lebaran",
    ],
  },
  {
    name: "Personal Care & Beauty",
    type: "EXPENSE",
    parent: "Lifestyle",
    remarks: "Skincare, make-up, perfume, salon, barber, massage. Everyday soap and shampoo go to Groceries.",
    keywords: [
      "skincare", "sabun muka", "facial wash", "serum", "sunscreen", "moisturizer", "toner", "makeup", "make up", "kosmetik", "lipstik",
      "parfum", "salon", "potong rambut", "barber", "cukur", "creambath", "pijat", "massage", "sociolla", "sociola", "soco", "watsons", "guardian",
    ],
  },
  {
    name: "Entertainment & Hobbies",
    type: "EXPENSE",
    parent: "Lifestyle",
    from: ["Entertaiment"],
    remarks: "Going out and hobbies: cinema, concerts, games, hobby gear, fandom and merch, sport and gym. Monthly apps go to Subscriptions.",
    keywords: [
      "nonton", "bioskop", "xxi", "cgv", "cinepolis", "konser", "tiket konser", "karaoke", "game", "steam", "playstation", "top up game",
      "hobi", "figure", "merch", "album", "lightstick", "lampu suju", "weverse", "gym", "futsal", "badminton", "renang", "fanmeet",
    ],
  },
  {
    name: "Subscriptions",
    type: "EXPENSE",
    parent: "Lifestyle",
    remarks: "Apps and services paid every month or year: Netflix, YouTube Premium, Spotify, iCloud, Google One. Internet and phone credit go to Internet & Phone.",
    keywords: [
      "netflix", "youtube", "youtube premium", "spotify", "disney", "vidio", "prime video", "wetv", "icloud", "google one", "google storage",
      "chatgpt", "canva", "apple music", "langganan", "subscription", "yt music", "ymusic", "yt premium", "viu", "iqiyi", "爱奇艺",
    ],
  },
  {
    name: "Travel & Holidays",
    type: "EXPENSE",
    parent: "Lifestyle",
    remarks: "Trips away from home: flights, trains and buses out of town, hotels, tours, going home for Lebaran. Tag the trip's analytics account. Daily rides go to Ride-hailing & Transit.",
    keywords: [
      "tiket pesawat", "pesawat", "tiket kereta", "kereta api", "whoosh", "redbus", "bus malam", "travel", "hotel", "penginapan", "villa",
      "airbnb", "traveloka", "tiket.com", "agoda", "liburan", "wisata", "mudik",
    ],
  },

  /* ------------------------------ Giving ------------------------------ */
  {
    name: "Gifts & Social",
    type: "EXPENSE",
    parent: "Giving",
    from: ["Gift Given"],
    remarks: "Gifts and social occasions for others: wedding and birth gifts, kondangan, visiting a new baby, oleh-oleh, Lebaran money for others, treating others. Zakat and donations go to Charity & Religious.",
    keywords: [
      "kado", "hadiah", "gift", "kondangan", "nikahan", "amplop", "angpao", "angpau", "thr", "tilik bayi", "jenguk", "oleh-oleh",
      "oleh oleh", "hampers", "parsel", "traktir", "7 bulanan", "tujuh bulanan", "sumbangan", "tuker uang", "buat anaknya",
    ],
  },
  {
    name: "Charity & Religious",
    type: "EXPENSE",
    parent: "Giving",
    remarks: "Zakat, fidyah, infaq, sedekah, qurban, aqiqah, wakaf, an honorarium for an ustadz, donations, pengajian funds and jimpitan.",
    keywords: [
      "zakat", "zakat fitrah", "zakat mal", "fidyah", "infaq", "infak", "sedekah", "shodaqoh", "wakaf", "qurban", "kurban", "aqiqah",
      "bisyaroh", "donasi", "kitabisa", "masjid", "sumbangan masjid", "panti asuhan", "yatim", "baznas", "dompet dhuafa", "kotak amal", "pengajian", "kas pengajian", "jimpitan",
    ],
  },

  /* ------------------------------ Finance ------------------------------ */
  {
    name: "Bank & Admin Fees",
    type: "EXPENSE",
    parent: "Finance",
    from: ["Service & Admin Fee"],
    remarks: "Bank monthly fees, transfer fees, notification charges, card annual fees, late fees and card interest. Taxes go to Taxes & Documents.",
    keywords: [
      "adm", "adm bca", "adm btn", "adm bri", "adm mandiri", "adm cimb", "biaya admin", "admin bank", "admin fee", "biaya transfer",
      "fee tf", "fee transfer", "adm cicilan", "bi fast", "trx notification charge", "notifikasi", "iuran tahunan", "annual fee", "biaya kartu",
      "denda keterlambatan", "bunga kartu kredit", "materai",
    ],
  },
  {
    name: "Taxes & Documents",
    type: "EXPENSE",
    parent: "Finance",
    from: ["Tax & Document"],
    remarks: "Income tax, property tax (PBB, BPHTB), notary, ID card, family card, birth certificate, passport, visa, police record. Vehicle tax goes to Vehicle Tax & Insurance.",
    keywords: [
      "pajak", "pph", "spt", "lapor spt", "pbb", "bphtb", "notaris", "dukcapil", "ktp", "kartu keluarga", "akta", "akta lahir", "paspor",
      "passport", "visa", "legalisir", "skck",
    ],
  },
  {
    name: "Installments",
    type: "EXPENSE",
    parent: "Finance",
    remarks: "Paying off something bought on credit when the purchase itself was not entered: motorbike leasing, bank installment loans, paylater. The house goes to Mortgage & Rent, personal loans tracked in Debts to Loan Expense.",
    keywords: [
      "cicilan", "cicilan beat", "cicilan motor", "cicilan hp", "cicilan bri", "angsuran", "angsuran motor", "adira", "wom finance",
      "leasing", "kredivo", "akulaku", "spaylater", "shopee paylater", "gopaylater", "paylater", "home credit", "kredit plus",
    ],
  },
  {
    name: "Investment Loss",
    type: "EXPENSE",
    parent: "Finance",
    from: ["Investasi - Loss"],
    remarks: "A realised loss on an investment.",
    keywords: ["rugi", "cut loss", "rugi saham", "rugi reksadana"],
  },

  /* ------------------------------ top level ------------------------------ */
  {
    name: "Side Business Expense",
    type: "EXPENSE",
    from: ["Shop Expense"],
    remarks: "Costs of a side business: stock, ads, packing, platform fees. Household spending stays in its own category.",
    keywords: ["dropship", "iklan shopee", "saldo iklan", "packing", "kardus", "bahan jualan", "modal jualan", "stok jualan", "ongkir jualan"],
  },
  {
    name: "Other Expense",
    type: "EXPENSE",
    remarks: "Only what fits nowhere else. Keep it small: when a kind of spending repeats, give it a category.",
    keywords: ["lain-lain", "lainnya", "misc"],
  },

  /* ------------------------------ income ------------------------------ */
  {
    name: "Salary",
    type: "INCOME",
    remarks: "Regular pay from an employer.",
    keywords: ["gaji", "gaji bulanan", "salary", "payroll", "penghasilan"],
  },
  {
    name: "Bonus & Allowances",
    type: "INCOME",
    remarks: "THR, bonuses, incentives, allowances (birth, meals, overtime), back pay.",
    keywords: ["thr", "tambahan thr", "bonus", "insentif", "incentive", "tunjangan", "tunjangan lahir", "uang makan", "uang lembur", "lembur", "rapel", "jasa produksi"],
  },
  {
    name: "Side Income & Fees",
    type: "INCOME",
    remarks: "Pay for work outside the job: freelance, fees, commissions, honoraria.",
    keywords: ["fee", "jasa", "honor", "honorarium", "komisi", "freelance", "project", "endorse", "lapor spt"],
  },
  {
    name: "Side Business Income",
    type: "INCOME",
    from: ["Shop Income"],
    remarks: "Sales of the side business.",
    keywords: ["penjualan", "jualan", "omzet", "pencairan shopee", "pencairan tokopedia"],
  },
  {
    name: "Investment Income",
    type: "INCOME",
    from: ["Investasi - Gain"],
    remarks: "Interest, dividends, coupons and realised gains.",
    keywords: ["bunga", "bunga deposito", "interest", "dividen", "dividend", "gain", "profit", "reksadana", "saham", "kupon", "sukuk", "sbn"],
  },
  {
    name: "Gifts Received",
    type: "INCOME",
    from: ["Gift Received"],
    remarks: "Money given to the household: wedding and birth gifts, angpao.",
    keywords: ["hadiah", "kado", "angpao", "angpau", "sumbangan", "kondangan", "buat adek"],
  },
  {
    name: "Reimbursements",
    type: "INCOME",
    remarks: "Money paid back for something paid first: office claims, trip advances and settlements, refunds from friends or shops. Not new income.",
    keywords: ["reimburse", "reimbursement", "klaim", "claim", "refund", "ganti uang", "umpd", "uang muka dinas", "perjalanan dinas", "deklarasi", "pengembalian dana"],
  },
  {
    name: "Other Income",
    type: "INCOME",
    remarks: "Only what fits nowhere else: selling used things, dowry money moved in.",
    keywords: ["jual barang bekas", "barang bekas", "preloved", "mahar", "lain-lain"],
  },
];

/** Notes and keywords for the categories the app relies on; their names and types never change. */
export const planFixed: { name: string; remarks: string; keywords?: string[] }[] = [
  { name: "Opening Balance", remarks: "The money already in an account when it is added. Made by the account form. Not in reports." },
  { name: "Opening Balance Out", remarks: "A negative starting balance, such as a credit card that already owes. Made by the account form. Not in reports." },
  { name: "Adjustment In", remarks: "A difference found by Reconcile that adds money. Made by Reconcile only." },
  { name: "Adjustment Out", remarks: "A difference found by Reconcile that takes money away. Made by Reconcile only." },
  { name: "Loan Income", remarks: "A personal loan tracked in Debts: money paid back to you, or money you borrow.", keywords: ["balikin uang", "bayar hutang", "bayar utang", "pelunasan pinjaman"] },
  { name: "Loan Expense", remarks: "A personal loan tracked in Debts: money you lend, or your repayment.", keywords: ["kasih pinjam", "pinjamkan", "pinjemin", "powercash", "power cash"] },
  { name: "Transfer In", remarks: "Money arriving from another of your own accounts. Made by the transfer form." },
  { name: "Transfer Out", remarks: "Money leaving for another of your own accounts. Made by the transfer form." },
  { name: "Office Income", remarks: "Office or held money coming in: in account balances, not in wealth or reports." },
  { name: "Office Expense", remarks: "Office or held money going out: in account balances, not in wealth or reports.", keywords: ["reimburse kantor"] },
];

/** Old categories that are archived (they keep their rows). */
export const planArchive = ["Cancelled Income Transaction", "Cancelled Expense Transaction"];

/**
 * Rows to move by their description (docs/19-CATEGORIES.md §6): each looks only at its own source, and
 * only at the listed destinations, so a word cannot pull a row across the whole ledger.
 */
export const planMoves: MoveRule[] = [
  { from: "Dining Out", to: ["Groceries", "Baby & Kids"] },
  { from: "Groceries", to: ["Baby & Kids", "Utilities", "Home Maintenance & Repairs"], extra: { Utilities: ["gas"] } },
  {
    from: "Renovation",
    to: ["Mortgage & Rent", "Home Maintenance & Repairs", "Furniture & Appliances", "Utilities"],
    // the house installment is "cicilan ke-20/180": in Renovation that is the mortgage, not a credit purchase
    extra: { "Mortgage & Rent": ["kos", "cicilan"] },
  },
  { from: "Utilities", to: ["Internet & Phone"] },
  { from: "Internet & Phone", to: ["Subscriptions"] },
  {
    from: "Ride-hailing & Transit",
    to: ["Fuel", "Parking & Tolls", "Vehicle Service & Parts", "Vehicle Tax & Insurance", "Travel & Holidays"],
    extra: {
      // Mobil is a fuel station brand (owner, 2026-12-08); "servis mobil" and the like are longer and win
      Fuel: ["mobil"],
      "Parking & Tolls": ["tol", "toll"],
      "Vehicle Service & Parts": ["oli", "ban", "aki", "servis", "service"],
      "Travel & Holidays": ["kai", "kereta", "tiket"],
    },
  },
  { from: "Husband's Family Support", to: ["Installments"] },
  { from: "Wife's Family Support", to: ["Installments"] },
  { from: "Gifts & Social", to: ["Charity & Religious"] },
  { from: "Entertainment & Hobbies", to: ["Subscriptions", "Travel & Holidays"] },
  { from: "Clothing & Accessories", to: ["Personal Care & Beauty", "Baby & Kids"] },
  { from: "Medical & Pharmacy", to: ["Health & Life Insurance", "Baby & Kids"] },
  {
    from: "Bank & Admin Fees",
    to: ["Vehicle Service & Parts", "Vehicle Tax & Insurance", "Taxes & Documents", "Installments"],
    extra: { "Vehicle Service & Parts": ["servis", "service", "oli"] },
  },
  {
    from: "Furniture & Appliances",
    to: ["Taxes & Documents", "Baby & Kids", "Home Maintenance & Repairs", "Renovation", "Utilities"],
    extra: { Utilities: ["keamanan"] },
  },
  { from: "Other Income", to: ["Bonus & Allowances", "Reimbursements", "Investment Income", "Side Income & Fees", "Salary"] },
  { from: "Gifts Received", to: ["Bonus & Allowances"], extra: { "Bonus & Allowances": ["tunjangan lahir"] } },
  { from: "Adjustment In", to: ["Opening Balance"], extra: { "Opening Balance": ["opening balance", "saldo awal"] } },
];
