import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseChangelog } from "./changelog.rules";

const sample = `# Changelog

Notes about the file.
- not a change

## 0.2.0 · 2026-12-10

### Added
- One
- Two

### Fixed
- Three

## 0.1.0 · 2026-12-01

### Added
- First
`;

describe("parseChangelog", () => {
  it("reads releases, their sections and lines, newest first", () =>
    expect(parseChangelog(sample)).toEqual([
      {
        version: "0.2.0",
        date: "2026-12-10",
        sections: [
          { kind: "Added", items: ["One", "Two"] },
          { kind: "Fixed", items: ["Three"] },
        ],
      },
      { version: "0.1.0", date: "2026-12-01", sections: [{ kind: "Added", items: ["First"] }] },
    ]));

  it("reads Windows line ends", () => expect(parseChangelog(sample.replaceAll("\n", "\r\n"))).toHaveLength(2));
});

describe("CHANGELOG.md", () => {
  const root = path.join(__dirname, "..", "..");
  const releases = parseChangelog(readFileSync(path.join(root, "CHANGELOG.md"), "utf8"));
  const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { version: string };

  it("starts with the version in package.json, so a master push carries its notes", () => expect(releases[0]?.version).toBe(version));

  it("has every release with at least one line, newest first", () => {
    for (const release of releases) expect(release.sections.flatMap((s) => s.items).length, release.version).toBeGreaterThan(0);
    const order = releases.map((r) => r.version.split(".").map(Number));
    for (let i = 1; i < order.length; i++) {
      const [a, b] = [order[i - 1]!, order[i]!];
      expect(a[0]! * 1e6 + a[1]! * 1e3 + a[2]! > b[0]! * 1e6 + b[1]! * 1e3 + b[2]!).toBe(true);
    }
  });
});
