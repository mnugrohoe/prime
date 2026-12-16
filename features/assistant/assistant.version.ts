// The chat's own model, "Prime-a.b" (owner 2026-12-16): the dictionary reads first and only what it cannot
// read goes on to an AI model. `a` changes when routing or a reply's shape changes, `b` when it learns new
// words or phrasings; each version is written in the review log (docs/07-AI-FALLBACK.md).

export const PRIME_MODEL = "prime";
export const PRIME_MODEL_VERSION = "1.1";
export const PRIME_MODEL_LABEL = `Prime-${PRIME_MODEL_VERSION}`;
