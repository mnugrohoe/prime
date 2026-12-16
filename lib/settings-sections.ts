// The Settings pages, in sidebar order (docs/02-DESIGN.md §3.4). Pure, shared by the sidebar
// (client) and the Settings screen (server).
// `group`: "account" is the user's own, "household" is shared data, "developer" is for running Prime,
// "app" is about Prime itself.
// `access`: who may open it (lib/roles.ts).

import type { Access } from "./roles";

export const settingsSections = [
  { key: "profile", group: "account", access: "member" },
  { key: "alerts", group: "account", access: "member" },
  { key: "security", group: "account", access: "member" },
  { key: "apiKeys", group: "account", access: "member" },
  { key: "vendors", group: "household", access: "member" },
  { key: "members", group: "household", access: "admin" },
  { key: "spreadsheets", group: "household", access: "admin" },
  { key: "emailSender", group: "household", access: "admin" },
  { key: "data", group: "household", access: "admin" },
  { key: "developer", group: "developer", access: "developer" },
  { key: "guide", group: "app", access: "member" },
  { key: "about", group: "app", access: "member" },
] as const satisfies readonly { key: string; group: string; access: Access }[];

export type SettingsSection = (typeof settingsSections)[number]["key"];

/** URL slug of a section: `emailSender` is `/settings/email-sender`. */
export function settingsPath(section: SettingsSection): string {
  return `/settings/${section.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
}

export function sectionFromSlug(slug: string): SettingsSection | undefined {
  return settingsSections.find((s) => settingsPath(s.key) === `/settings/${slug}`)?.key;
}

/** Pages that left Settings for the sidebar (owner, 2026-12-08): their old slug and where they live now. */
export const movedFromSettings: Record<string, string> = {
  categories: "/categories",
  "analytics-accounts": "/analytics-accounts",
};

export const SETTINGS_HOME: SettingsSection = "profile";
