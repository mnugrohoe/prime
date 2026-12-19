// Public door of the assistant feature (C1): the tools a chat may call, and the one that runs them.
export { assistantTools, runAssistantTool, toolCatalog, type AssistantToolName } from "./assistant.tools";
export { canRead, chooseOption, replyTo, type FallbackHooks, type ReplyTrace } from "./assistant.reply";
export { CONFIDENCE_MIN, type Step } from "./assistant.confidence";
export type { ModelOption } from "./assistant.gemini";
export { anyModelKey, listModels, modelFor } from "./assistant.models";
export { checkAiProviders, type AiCheck } from "./assistant.check";
export type { ModelAttempt, ModelProvider } from "./assistant.model";
export { savedChanges, undoneIds, type BotReply, type Draft } from "./assistant.draft";
export type { Named } from "./assistant.reader";
export { isLinking } from "./assistant.links";
export { linkSaved, revert, reviseSaved } from "./assistant.revise";
export { isCorrection, isDelete, isNo, isYes } from "./assistant.words";
export { PRIME_MODEL, PRIME_MODEL_LABEL, PRIME_MODEL_VERSION } from "./assistant.version";
