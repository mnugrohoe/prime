// Reads CHANGELOG.md (its format is written at its top): `## <version> · <date>`, then `### <kind>`
// headings with `- ` lines. Pure, so it is tested without the file.

export interface ReleaseSection {
  /** As written: Added, Changed, Fixed. */
  kind: string;
  items: string[];
}

export interface Release {
  version: string;
  /** yyyy-mm-dd */
  date: string;
  sections: ReleaseSection[];
}

const releaseLine = /^## (\d+\.\d+\.\d+) · (\d{4}-\d{2}-\d{2})\s*$/;

/** The releases, newest first as written. Text before the first release is the file's own notes. */
export function parseChangelog(markdown: string): Release[] {
  const releases: Release[] = [];
  let section: ReleaseSection | null = null;
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const release = releaseLine.exec(line);
    if (release) {
      releases.push({ version: release[1]!, date: release[2]!, sections: [] });
      section = null;
      continue;
    }
    const current = releases.at(-1);
    if (!current) continue;
    if (line.startsWith("### ")) {
      section = { kind: line.slice(4).trim(), items: [] };
      current.sections.push(section);
    } else if (line.startsWith("- ") && section) {
      section.items.push(line.slice(2).trim());
    }
  }
  return releases;
}
