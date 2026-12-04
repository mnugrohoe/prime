// The Settings pages, in sidebar order (docs/02-DESIGN.md §3.4). Pure, shared by the sidebar
// (client) and the Settings screen (server). Categories, Vendors (Q96) and Members (F8) join here.

export const settingsSections = [
  { key: "profile", adminOnly: false },
  { key: "alerts", adminOnly: false },
  { key: "security", adminOnly: false },
  { key: "spreadsheets", adminOnly: true },
  { key: "emailSender", adminOnly: true },
  { key: "data", adminOnly: true },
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
