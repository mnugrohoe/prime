// The Settings pages, in sidebar order (docs/02-DESIGN.md §3.4). Pure, shared by the sidebar
// (client) and the Settings screen (server). Vendors (Q96) join here.
// `group`: "account" is the user's own, "household" is shared data, "developer" is for running Prime.
// `access`: who may open it (lib/roles.ts).

import type { Access } from "./roles";

export const settingsSections = [
  { key: "profile", group: "account", access: "member" },
  { key: "alerts", group: "account", access: "member" },
  { key: "security", group: "account", access: "member" },
  { key: "apiKeys", group: "account", access: "member" },
  { key: "categories", group: "household", access: "member" },
  { key: "analyticsAccounts", group: "household", access: "member" },
  { key: "members", group: "household", access: "admin" },
  { key: "spreadsheets", group: "household", access: "admin" },
  { key: "emailSender", group: "household", access: "admin" },
  { key: "data", group: "household", access: "admin" },
  { key: "developer", group: "developer", access: "developer" },
] as const satisfies readonly { key: string; group: string; access: Access }[];

export type SettingsSection = (typeof settingsSections)[number]["key"];

/** URL slug of a section: `emailSender` is `/settings/email-sender`. */
export function settingsPath(section: SettingsSection): string {
  return `/settings/${section.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
}

export function sectionFromSlug(slug: string): SettingsSection | undefined {
  return settingsSections.find((s) => settingsPath(s.key) === `/settings/${slug}`)?.key;
}

export const SETTINGS_HOME: SettingsSection = "profile";
