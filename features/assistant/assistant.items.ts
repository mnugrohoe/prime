import type { Draft } from "./assistant.draft";
import { ownAccount, readMessage, type ReaderContext } from "./assistant.reader";

// Several items in one message (owner 2026-12-15: "indomaret 20rb, sempol 10rb, susu jahe 25rb pake cash istri").
// The message is cut at commas, new lines, "dan", "+" and the like; every piece with its own amount is one item, a
// piece with no amount ("pake cash istri") is shared text. An item takes its own account, category and day when it
// says them, and the shared account and day otherwise. Nothing is guessed: a gap stays a gap and is asked once.
// Pure, and it never changes how a single entry is read (readMessage and decide stay as they are).

// a comma between digits is a decimal mark ("1,5jt"), not a break
const BREAK = /\s*(?:\n|;|\+|&|(?<!\d),(?!\d)|\s+(?:dan|lalu|sama|trus|terus|and)\s+)\s*/iu;

/** The items of a message that lists two or more amounts, or null when it is one entry (or cannot be cut cleanly). */
export function splitItems(message: string, context: ReaderContext): Draft[] | null {
  const whole = ownAccount(readMessage(message, context), context.person);
  if (whole.amount.kind !== "many") return null;
  const pieces = message.split(BREAK).map((p) => p.trim()).filter(Boolean);
  const readings = pieces.map((piece) => ownAccount(readMessage(piece, context), context.person));
  const items = readings.filter((r) => r.amount.kind !== "none");
  // every piece with an amount holds exactly one: "kopi 25rb 30rb" is a question, not two items
  if (items.length < 2 || items.some((r) => r.amount.kind !== "one")) return null;
  return items.map((r): Draft => {
    const ownDate = !r.dateAssumed && r.date.kind === "one" ? r.date.value : null;
    const sharedDate = !whole.dateAssumed && whole.date.kind === "one" ? whole.date.value : null;
    return {
      amount: r.amount.kind === "one" ? r.amount.value : null,
      date: ownDate ?? sharedDate ?? (whole.dateAssumed ? (r.date.kind === "one" ? r.date.value : null) : null),
      account: r.account.kind === "one" ? r.account.value : whole.account.kind === "one" ? whole.account.value : null,
      category: r.category.kind === "one" ? r.category.value : null,
      description: r.description,
    };
  });
}
