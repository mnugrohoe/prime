import type { FeatureManifest } from "@/lib/feature-manifest";
import { manifest as about } from "./about/manifest";
import { manifest as accounts } from "./accounts/manifest";
import { manifest as analyticsAccounts } from "./analytics-accounts/manifest";
import { manifest as assets } from "./assets/manifest";
import { manifest as api } from "./api/manifest";
import { manifest as apiKeys } from "./api-keys/manifest";
import { manifest as assistant } from "./assistant/manifest";
import { manifest as chat } from "./chat/manifest";
import { manifest as mcp } from "./mcp/manifest";
import { manifest as telegram } from "./telegram/manifest";
import { manifest as auth } from "./auth/manifest";
import { manifest as budgets } from "./budgets/manifest";
import { manifest as calendar } from "./calendar/manifest";
import { manifest as categories } from "./categories/manifest";
import { manifest as dashboard } from "./dashboard/manifest";
import { manifest as debts } from "./debts/manifest";
import { manifest as designDraft } from "./design-draft/manifest";
import { manifest as designSystem } from "./design-system/manifest";
import { manifest as exchangeRates } from "./exchange-rates/manifest";
import { manifest as guide } from "./guide/manifest";
import { manifest as jobs } from "./jobs/manifest";
import { manifest as more } from "./more/manifest";
import { manifest as notifications } from "./notifications/manifest";
import { manifest as progress } from "./progress/manifest";
import { manifest as recurring } from "./recurring/manifest";
import { manifest as reports } from "./reports/manifest";
import { manifest as search } from "./search/manifest";
import { manifest as reminders } from "./reminders/manifest";
import { manifest as fuel } from "./fuel/manifest";
import { manifest as importantDates } from "./important-dates/manifest";
import { manifest as maintenance } from "./maintenance/manifest";
import { manifest as settings } from "./settings/manifest";
import { manifest as vehicles } from "./vehicles/manifest";
import { manifest as vendors } from "./vendors/manifest";
import { manifest as todos } from "./todos/manifest";
import { manifest as sync } from "./sync/manifest";
import { manifest as transactions } from "./transactions/manifest";
import { manifest as users } from "./users/manifest";

// Every feature's manifest (lib/feature-manifest.ts), in sidebar order within each category. Manifests
// are pure data, so this is the one place outside a feature that may import a file of it other than its
// doors (docs/06-AGENTS.md §2). manifests.test.ts checks that every folder is here.

export const featureManifests: readonly FeatureManifest[] = [
  dashboard,
  notifications,
  more,
  transactions,
  accounts,
  budgets,
  calendar,
  recurring,
  debts,
  categories,
  analyticsAccounts,
  reports,
  assets,
  fuel,
  importantDates,
  maintenance,
  settings,
  vehicles,
  vendors,
  users,
  apiKeys,
  guide,
  about,
  auth,
  search,
  api,
  sync,
  exchangeRates,
  jobs,
  assistant,
  chat,
  mcp,
  telegram,
  reminders,
  todos,
  progress,
  designSystem,
  designDraft,
];
