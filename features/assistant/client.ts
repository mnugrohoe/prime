// Client-safe door of the assistant: the reply shapes and the pure rules on them. No server code.
export { savedChanges, undoneIds, type BotReply, type Draft } from "./assistant.draft";
export type { Named } from "./assistant.reader";
export { repairMarkdown } from "./assistant.markdown";
