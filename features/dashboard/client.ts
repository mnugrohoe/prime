// Client-safe door of Home: the attention list and the entry form it opens, for the notifications page
// (features/notifications). No server code (docs/03-ARCHITECTURE.md §1).
export { AttentionList, type AttentionItem } from "./dashboard-cards";
export { HomeEntryProvider, PayButton, type HomeEntryData } from "./home-entry";
export { doneButton, itemTitle } from "./reminder-slots";
