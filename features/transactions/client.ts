// Client-safe door of the transactions feature: no server code, so client components of other features
// can import it (docs/03-ARCHITECTURE.md §1).
export { ListRangeProvider } from "./list-range";
