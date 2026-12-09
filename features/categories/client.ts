// Client-safe door of the categories feature: pure rules and types only, no server code, so client
// components of other features (the transaction form) can import it (docs/03-ARCHITECTURE.md §1).
export {
  entryModes,
  fullName,
  isFixed,
  isGroup,
  pickable,
  rollUp,
  treeOrder,
  modeOf,
  mostUsed,
  suggestCategory,
  type Category,
  type EntryMode,
  type LearnedKeywords,
} from "./category.rules";
