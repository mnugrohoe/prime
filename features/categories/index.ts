// Public door of the categories feature (R1.3). Its own page in the Finance group (owner, 2026-12-08).
export { saveCategory, setCategoryActive } from "./category.actions";
export { findCategoryByName, listCategories } from "./category.queries";
export { readLearnedKeywords, relearnKeywords } from "./category.learn";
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
  type LearnedKeywords,
  type EntryMode,
} from "./category.rules";
export { categoryInputSchema, type CategoryInput } from "./category.schema";
export { categoryIcon, categoryIconKeys, defaultCategoryIcon, isCategoryIcon, type CategoryIconKey } from "./category.icons";
export { CategoryIcon } from "./category-icon";
export { CategoriesPanel, type CategoriesText } from "./categories-panel";
export { CategoriesScreen, generateMetadata } from "./categories-screen";
