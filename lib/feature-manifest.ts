// A feature's manifest (owner, 2026-12-08, after Odoo's __manifest__.py): one `manifest.ts` in every
// folder under `features/`, saying what the feature is, which features it needs, what it owns and where
// it is written down. Pure data with no imports beyond this file, so any code may read it: the About
// page lists them (features/about) and `features/manifests.test.ts` checks them against the code.

/** Where the feature sits; the sidebar's groups, plus the parts nobody opens as a page. */
export type FeatureCategory = "overview" | "finance" | "settings" | "platform" | "experimental";

/**
 * `stable`: in use on production. `beta`: shipped, still changing. `experimental`: Developers only.
 * `internal`: no page of its own; other features or jobs call it.
 */
export type FeatureStatus = "stable" | "beta" | "experimental" | "internal";

/** An outside service the feature cannot work without. */
export type FeatureService = "supabase" | "sheets" | "gmail" | "brandfetch" | "exchange-rates" | "vercel-cron" | "telegram";

export interface FeatureManifest {
  /** The folder name under `features/`. */
  key: string;
  /** English name, as the sidebar says it. */
  name: string;
  /** One sentence: what it does for the household. */
  summary: string;
  category: FeatureCategory;
  status: FeatureStatus;
  /** The app version it first reached `master` in. */
  since: string;
  /**
   * Every other feature it imports, by folder name, sorted. Like Odoo's `depends`, but checked: the test
   * fails when the code imports a feature that is not listed, or lists one it does not import.
   */
  depends: readonly string[];
  /** Pages it draws, without the locale prefix. */
  routes: readonly string[];
  /** Tables or spreadsheet tabs it owns: the only feature that writes them. */
  data: readonly string[];
  /** Outside services it needs. */
  services: readonly FeatureService[];
  /** Where it is written down: `docs/<file>.md` with a section, or `DESIGN.md`. */
  docs: readonly string[];
}

/** Types the manifest and keeps its literal values. */
export function defineManifest<const M extends FeatureManifest>(manifest: M): M {
  return manifest;
}
