// Client-safe door of the search feature: pure rules and types only, so the palette in the app shell
// (components/sidebar/nav-search.tsx) can use them without server code (docs/03-ARCHITECTURE.md §1).
export { addActions, MIN_QUERY, type AddActionKey, type RecordHit, type RecordKind } from "./search.rules";
