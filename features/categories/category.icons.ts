import type { TransactionType } from "@/lib/domain";

// Category icons (owner, 2026-12-10). A category stores one key of this set (lucide icon names); the
// picker in the category form offers them all. A category with none shows the default for its name.
// Pure and client-safe: the components live in category-icon.tsx.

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

export type CategoryIconKey = (typeof categoryIconKeys)[number];

export function isCategoryIcon(value: unknown): value is CategoryIconKey {
  return typeof value === "string" && (categoryIconKeys as readonly string[]).includes(value);
}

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
  return byName[name] ?? byType[type] ?? "tag";
}

/** The icon a category shows: its own, else the default. */
export function categoryIcon(category: { name: string; type: TransactionType; icon?: string | null }): CategoryIconKey {
  return isCategoryIcon(category.icon) ? category.icon : defaultCategoryIcon(category.name, category.type);
}
