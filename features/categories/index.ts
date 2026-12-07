// Public door of the categories feature (R1.3). The list and form are a Settings section (Q96).
export { saveCategory, setCategoryActive } from "./category.actions";
export { findCategoryByName, listCategories } from "./category.queries";
export {
  childrenOf,
  defaultFlags,
  entryModes,
  fullName,
  isGroup,
  parentProblem,
  pickable,
  rollUp,
  treeOrder,
  withChildren,
  type GroupTotal,
  fixedCategories,
  isFixed,
  modeOf,
  mostUsed,
  normalizeKeyword,
  suggestCategory,
  type Category,
  type EntryMode,
} from "./category.rules";
export { categoryInputSchema, type CategoryInput } from "./category.schema";
export { CategoriesPanel, type CategoriesText } from "./categories-panel";
