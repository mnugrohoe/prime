// Client-safe door of the assistant: the reply shapes and the pure rules on them. No server code.
export { savedChanges, undoneIds, type BotReply, type Draft, type SavedChange } from "./assistant.draft";
export type { Named } from "./assistant.reader";
export type { EntryState } from "./assistant.draft";
export { repairMarkdown } from "./assistant.markdown";
export { TOP } from "./assistant.rules";
export { PRIME_MODEL, PRIME_MODEL_LABEL } from "./assistant.version";
export { CONFIDENCE_MIN, type Step } from "./assistant.confidence";
export { linkNames } from "./assistant.links";
