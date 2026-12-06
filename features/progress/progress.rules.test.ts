import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inlineParts, parsePlan } from "./progress.rules";

const plan = `# 08. IMPLEMENTATION
**Last updated:** 2026-12-06

## 1. Next up
**Owner**
1. Create the Vercel project.

**Coding**
1. Unit tests.
2. F14 check.

## 2. Foundation (about 16 sessions)
Done when: the app runs on a phone.

| Step | Who | What |
|---|---|---|
| F1 ✅ | O | Sheets ready |
| F7 🟡 | O+C | Email |
| F16 | C | Deploy |

| Name | Note |
|---|---|
| not a step | skipped |

## 3. R1: expense logging (about 12 sessions)
| Step | What |
|---|---|
| R1.1 ✅ | Money rules |

## 9. Later
- Tests of controllers
- Offline mode
`;

describe("parsePlan", () => {
  const parsed = parsePlan(plan);
  it("reads the date and the next-up lists", () => {
    expect(parsed.updated).toBe("2026-12-06");
    expect(parsed.next).toEqual({ owner: ["Create the Vercel project."], coding: ["Unit tests.", "F14 check."] });
  });
  it("reads releases with steps, status and owner, skipping other tables", () => {
    const [foundation, r1] = parsed.releases;
    expect(foundation).toMatchObject({ name: "Foundation", estimate: "about 16 sessions", doneWhen: "the app runs on a phone.", done: 1, started: 1 });
    expect(foundation!.steps).toEqual([
      { id: "F1", status: "done", who: "owner", what: "Sheets ready" },
      { id: "F7", status: "started", who: "together", what: "Email" },
      { id: "F16", status: "todo", who: "coding", what: "Deploy" },
    ]);
    expect(r1!.steps[0]!.who).toBeUndefined();
  });
  it("points at the first release with work left, and lists Later", () => {
    expect(parsed.current).toBe(0);
    expect(parsed.later).toEqual(["Tests of controllers", "Offline mode"]);
  });
  it("reads the real plan of record", () => {
    const real = parsePlan(readFileSync("docs/08-IMPLEMENTATION.md", "utf8"));
    expect(real.releases.length).toBeGreaterThan(1);
    expect(real.releases[0]!.steps.length).toBeGreaterThan(5);
    // the Owner and Coding labels must stay on lines of their own, or the Next up card goes empty
    expect(real.next.owner.length).toBeGreaterThan(0);
    expect(real.next.coding.length).toBeGreaterThan(0);
  });
});

describe("inlineParts", () => {
  it("splits code, bold and struck text, and keeps a link's words", () =>
    expect(inlineParts("Run `pnpm test`, **now**, ~~later~~ see [9 SETUP](09-SETUP.md).")).toEqual([
      { kind: "text", text: "Run " },
      { kind: "code", text: "pnpm test" },
      { kind: "text", text: ", " },
      { kind: "strong", text: "now" },
      { kind: "text", text: ", " },
      { kind: "struck", text: "later" },
      { kind: "text", text: " see 9 SETUP." },
    ]));
});
