import type { TransactionType } from "@/lib/domain";

// Category icons (owner, 2026-12-10). A category stores a lucide icon name; any of lucide's icons may be
// picked (the picker searches them all, owner: "like lucide's web search"). This set is what the picker
// suggests before a search and what draws without loading anything (category-icon.tsx); the defaults
// below come from it. A category with no icon, or a name lucide does not have, shows the default for its
// name. Pure and client-safe.

export const categoryIconKeys = [
  // food and home
  "utensils", "shopping-cart", "coffee", "house", "zap", "wifi", "hand-helping", "wrench", "hammer", "sofa", "lightbulb", "droplets", "flame", "bed",
  // getting around
  "fuel", "square-parking", "bus", "car", "bike", "plane",
  // family and health
  "baby", "graduation-cap", "users", "heart-handshake", "stethoscope", "pill", "heart-pulse", "dog", "dumbbell",
  // lifestyle
  "shirt", "sparkles", "scissors", "gamepad-2", "tv", "film", "music", "book-open", "smartphone", "laptop", "shopping-bag", "gift", "hand-heart", "moon", "star",
  // money
  "landmark", "file-text", "receipt", "calendar-clock", "credit-card", "trending-down", "trending-up", "briefcase", "store", "banknote", "wallet", "piggy-bank", "coins", "hand-coins", "shield-check",
  // moves and the rest
  "arrow-right-left", "arrow-up-right", "arrow-down-left", "scale", "handshake", "building-2", "package", "tag",
] as const;

/** One of the suggested set: draws at once, with no icon to load. */
export type CategoryIconKey = (typeof categoryIconKeys)[number];

/** A lucide icon name as it is spelled ("shopping-cart", "gamepad-2"). */
export const ICON_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function isCategoryIcon(value: unknown): value is string {
  return typeof value === "string" && value.length <= 60 && ICON_NAME.test(value);
}

export function isSuggestedIcon(value: string): value is CategoryIconKey {
  return (categoryIconKeys as readonly string[]).includes(value);
}

/**
 * Words a person types for an icon that lucide's names do not hold, English and Indonesian: the picker
 * puts these icons first. Lucide's own names are searched as well.
 */
export const iconWords: Record<string, string[]> = {
  food: ["utensils", "utensils-crossed", "pizza", "sandwich", "soup"], makan: ["utensils", "utensils-crossed", "soup"], makanan: ["utensils", "soup"],
  drink: ["coffee", "cup-soda", "beer", "wine"], minum: ["coffee", "cup-soda", "glass-water"], kopi: ["coffee"],
  grocery: ["shopping-cart", "shopping-basket", "carrot", "apple"], belanja: ["shopping-cart", "shopping-basket", "shopping-bag"], sayur: ["carrot", "salad"],
  home: ["house", "house-plus", "building"], rumah: ["house", "building"], rent: ["house", "key-round"], sewa: ["house", "key-round"], kpr: ["house", "landmark"],
  electricity: ["zap", "plug", "lightbulb"], listrik: ["zap", "plug", "lightbulb"], water: ["droplets", "glass-water"], air: ["droplets", "glass-water"], gas: ["flame"],
  internet: ["wifi", "globe", "router"], phone: ["smartphone", "phone"], pulsa: ["smartphone", "signal"], kuota: ["wifi", "signal"],
  staff: ["hand-helping", "user-round"], art: ["hand-helping", "user-round"], repair: ["wrench", "hammer", "drill"], perbaikan: ["wrench", "hammer"], renovasi: ["hammer", "paint-roller"],
  furniture: ["sofa", "armchair", "lamp"], perabot: ["sofa", "armchair"], fuel: ["fuel"], bensin: ["fuel"], bbm: ["fuel"], parking: ["square-parking", "circle-parking"], parkir: ["square-parking"], tol: ["route", "milestone"],
  transport: ["bus", "car", "train-front", "bike"], ojek: ["bike", "motorbike"], grab: ["car-taxi-front", "bike"], taxi: ["car-taxi-front"], mobil: ["car"], motor: ["bike", "motorbike"],
  baby: ["baby", "milk"], bayi: ["baby", "milk"], anak: ["baby", "users"], kids: ["baby", "toy-brick"], school: ["graduation-cap", "school", "book-open"], sekolah: ["graduation-cap", "school"], education: ["graduation-cap", "book-open"],
  family: ["users", "heart-handshake"], keluarga: ["users", "heart-handshake"], health: ["heart-pulse", "stethoscope", "pill"], sehat: ["heart-pulse"], doctor: ["stethoscope"], dokter: ["stethoscope"], obat: ["pill", "tablets"], medicine: ["pill"],
  insurance: ["shield-check", "umbrella"], asuransi: ["shield-check", "umbrella"], clothes: ["shirt"], baju: ["shirt"], pakaian: ["shirt"], beauty: ["sparkles", "scissors"], salon: ["scissors"],
  game: ["gamepad-2"], hobby: ["gamepad-2", "palette", "music"], hobi: ["gamepad-2", "palette"], movie: ["film", "clapperboard"], film: ["film"], music: ["music"], musik: ["music"],
  subscription: ["tv", "repeat", "calendar-sync"], langganan: ["tv", "repeat"], streaming: ["tv", "play"], travel: ["plane", "luggage", "map"], liburan: ["plane", "luggage", "palmtree"],
  gift: ["gift"], hadiah: ["gift"], kado: ["gift"], charity: ["hand-heart", "heart"], sedekah: ["hand-heart"], zakat: ["hand-heart", "moon"], infaq: ["hand-heart"], mosque: ["moon", "star"], masjid: ["moon"],
  bank: ["landmark", "building-2"], fee: ["receipt", "landmark"], biaya: ["receipt"], admin: ["receipt", "landmark"], tax: ["file-text", "receipt", "percent"], pajak: ["file-text", "percent"],
  installment: ["calendar-clock", "credit-card"], cicilan: ["calendar-clock", "credit-card"], card: ["credit-card"], kartu: ["credit-card"], loan: ["handshake", "hand-coins"], pinjaman: ["handshake", "hand-coins"], hutang: ["handshake", "hand-coins"],
  salary: ["briefcase", "banknote"], gaji: ["briefcase", "banknote"], bonus: ["banknote", "award"], money: ["banknote", "wallet", "coins"], uang: ["banknote", "wallet", "coins"], cash: ["banknote", "wallet"], tunai: ["banknote"],
  invest: ["trending-up", "chart-line", "piggy-bank"], investasi: ["trending-up", "chart-line"], saham: ["chart-candlestick", "trending-up"], savings: ["piggy-bank"], tabungan: ["piggy-bank"],
  business: ["store", "briefcase"], usaha: ["store"], bisnis: ["store", "briefcase"], office: ["building-2", "briefcase"], kantor: ["building-2"], transfer: ["arrow-right-left", "send"],
  pet: ["dog", "cat", "paw-print"], hewan: ["paw-print", "cat"], sport: ["dumbbell", "volleyball"], olahraga: ["dumbbell"], gym: ["dumbbell"],
};

/** The household's categories (docs/19-CATEGORIES.md) and the app's own, each with its icon. */
const byName: Record<string, CategoryIconKey> = {
  "Food & Dining": "utensils",
  Groceries: "shopping-cart",
  "Dining Out": "coffee",
  Home: "house",
  "Mortgage & Rent": "house",
  Utilities: "zap",
  "Internet & Phone": "wifi",
  "Household Staff": "hand-helping",
  "Home Maintenance & Repairs": "wrench",
  Renovation: "hammer",
  "Furniture & Appliances": "sofa",
  Transportation: "car",
  Fuel: "fuel",
  "Parking & Tolls": "square-parking",
  "Ride-hailing & Transit": "bus",
  "Vehicle Service & Parts": "wrench",
  "Vehicle Tax & Insurance": "shield-check",
  "Family & Kids": "users",
  "Baby & Kids": "baby",
  Education: "graduation-cap",
  "Husband's Family Support": "heart-handshake",
  "Wife's Family Support": "heart-handshake",
  Health: "heart-pulse",
  "Medical & Pharmacy": "pill",
  "Health & Life Insurance": "shield-check",
  Lifestyle: "sparkles",
  "Clothing & Accessories": "shirt",
  "Personal Care & Beauty": "sparkles",
  "Entertainment & Hobbies": "gamepad-2",
  Subscriptions: "tv",
  "Travel & Holidays": "plane",
  Giving: "gift",
  "Gifts & Social": "gift",
  "Charity & Religious": "hand-heart",
  Finance: "landmark",
  "Bank & Admin Fees": "landmark",
  "Taxes & Documents": "file-text",
  Installments: "calendar-clock",
  "Investment Loss": "trending-down",
  "Side Business Expense": "store",
  "Other Expense": "package",
  Salary: "briefcase",
  "Bonus & Allowances": "banknote",
  "Side Income & Fees": "coins",
  "Side Business Income": "store",
  "Investment Income": "trending-up",
  "Gifts Received": "gift",
  Reimbursements: "receipt",
  "Other Income": "wallet",
  "Opening Balance": "piggy-bank",
  "Opening Balance Out": "piggy-bank",
  "Adjustment In": "scale",
  "Adjustment Out": "scale",
  "Loan Income": "handshake",
  "Loan Expense": "handshake",
  "Transfer In": "arrow-down-left",
  "Transfer Out": "arrow-up-right",
  "Office Income": "building-2",
  "Office Expense": "building-2",
};

const byType: Record<TransactionType, CategoryIconKey> = {
  EXPENSE: "tag",
  INCOME: "wallet",
  TRANSFER_OUT: "arrow-up-right",
  TRANSFER_IN: "arrow-down-left",
  OFFICE_EXPENSE: "building-2",
  OFFICE_INCOME: "building-2",
};

/** The icon a category shows when it has none of its own: by its name, else by its type. */
export function defaultCategoryIcon(name: string, type: TransactionType): CategoryIconKey {
  // own keys only: a name like "constructor" must not reach Object.prototype (Cloudflare audit F-a3582fbb81)
  return (Object.hasOwn(byName, name) ? byName[name] : undefined) ?? (Object.hasOwn(byType, type) ? byType[type] : undefined) ?? "tag";
}

/** The icon a category shows: its own, else the default. */
export function categoryIcon(category: { name: string; type: TransactionType; icon?: string | null }): string {
  return isCategoryIcon(category.icon) ? category.icon : defaultCategoryIcon(category.name, category.type);
}

/**
 * Lucide names for a search, best first: icons for a word typed (`iconWords`), then names that start with
 * the search, then names that hold it. Every word must match ("credit card" finds "credit-card").
 */
export function searchIcons(query: string, names: readonly string[], limit = 96): string[] {
  const words = query.toLowerCase().trim().split(/[\s-]+/).filter(Boolean);
  if (words.length === 0) return [];
  const known = new Set(names);
  const out: string[] = [];
  const add = (name: string) => {
    if (known.has(name) && !out.includes(name)) out.push(name);
  };
  for (const word of words) for (const [key, list] of Object.entries(iconWords)) if (key.startsWith(word)) list.forEach(add);
  const joined = words.join("-");
  for (const name of names) if (name.startsWith(joined)) add(name);
  for (const name of names) if (words.every((w) => name.includes(w))) add(name);
  return out.slice(0, limit);
}
