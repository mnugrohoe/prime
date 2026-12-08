import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { featureManifests } from "./manifests";

// The manifests (lib/feature-manifest.ts) checked against the code, so they never drift: every feature
// folder has one and is listed, `depends` is exactly what its files import, routes are real pages, and
// the docs it names exist.

const root = path.join(__dirname, "..");
const featuresDir = __dirname;
const folders = readdirSync(featuresDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? files(path.join(dir, d.name)) : /\.tsx?$/.test(d.name) ? [path.join(dir, d.name)] : [],
  );
}

/** The other feature folders a feature's files import, sorted. */
function importedFeatures(key: string): string[] {
  const found = new Set<string>();
  for (const file of files(path.join(featuresDir, key))) {
    if (path.basename(file) === "manifest.ts") continue;
    for (const m of readFileSync(file, "utf8").matchAll(/["']@\/features\/([a-z-]+)/g)) {
      if (m[1] !== key && folders.includes(m[1]!)) found.add(m[1]!);
    }
  }
  return [...found].sort();
}

/** Every page and route handler under app/, as a path without the locale or route groups. */
const appRoutes = files(path.join(root, "app"))
  .filter((f) => /[\\/](page|route)\.tsx?$/.test(f))
  .map((f) =>
    path
      .relative(path.join(root, "app"), path.dirname(f))
      .split(path.sep)
      .filter((part) => part !== "[locale]" && !/^\(.+\)$/.test(part))
      .join("/"),
  )
  .map((r) => `/${r}`);

/** A manifest route matches a page when each segment is equal or the page's is dynamic. */
function routeExists(route: string): boolean {
  const asked = route.split("/");
  return appRoutes.some((page) => {
    const parts = page.split("/");
    return parts.length === asked.length && parts.every((part, i) => part === asked[i] || /^\[.+\]$/.test(part));
  });
}

const version = (v: string) => v.split(".").reduce((n, part) => n * 1000 + Number(part), 0);
const { version: appVersion } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { version: string };

describe("feature manifests", () => {
  it("every feature folder has a manifest, listed once in features/manifests.ts", () => {
    for (const key of folders) expect(existsSync(path.join(featuresDir, key, "manifest.ts")), key).toBe(true);
    expect(featureManifests.map((m) => m.key).sort()).toEqual(folders);
  });

  for (const m of featureManifests) {
    describe(m.key, () => {
      it("depends on exactly the features it imports", () => expect([...m.depends]).toEqual(importedFeatures(m.key)));

      it("draws only routes that exist", () => {
        for (const route of m.routes) expect(routeExists(route), route).toBe(true);
      });

      it("points to docs that exist", () => {
        for (const doc of m.docs) expect(existsSync(path.join(root, doc.split(" ")[0]!)), doc).toBe(true);
      });

      it("arrived in a version no later than the app's", () => expect(version(m.since)).toBeLessThanOrEqual(version(appVersion)));
    });
  }
});
