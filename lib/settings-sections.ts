// The Settings pages, in sidebar order (docs/02-DESIGN.md §3.4). Pure, shared by the sidebar
// (client) and the Settings screen (server). Vendors (Q96) and Members (F8) join here.
// `group`: "account" is the user's own, "household" is shared data; `adminOnly` hides it from members.

export const settingsSections = [
  { key: "profile", group: "account", adminOnly: false },
  { key: "alerts", group: "account", adminOnly: false },
  { key: "security", group: "account", adminOnly: false },
  { key: "categories", group: "household", adminOnly: false },
  { key: "analyticsAccounts", group: "household", adminOnly: false },
  { key: "spreadsheets", group: "household", adminOnly: true },
  { key: "emailSender", group: "household", adminOnly: true },
  { key: "data", group: "household", adminOnly: true },
] as const;

export type SettingsSection = (typeof settingsSections)[number]["key"];

/** URL slug of a section: `emailSender` is `/settings/email-sender`. */
export function settingsPath(section: SettingsSection): string {
  return `/settings/${section.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
}

export function sectionFromSlug(slug: string): SettingsSection | undefined {
  return settingsSections.find((s) => settingsPath(s.key) === `/settings/${slug}`)?.key;
}

export const SETTINGS_HOME: SettingsSection = "profile";
