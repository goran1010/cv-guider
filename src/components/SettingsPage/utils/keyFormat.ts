import { AI_PROVIDERS, type AiProvider } from "../../../core/index.ts";

const KEY_STARTS: Record<AiProvider, readonly string[]> = {
  groq: ["gsk_"],
  gemini: ["AIza", "AQ."],
};

// the other provider a key belongs to, going by how it starts, so it isn't sent to
// the wrong company
export function otherProviderOf(
  apiKey: string,
  provider: AiProvider,
): AiProvider | undefined {
  return AI_PROVIDERS.find(
    (other) =>
      other !== provider &&
      KEY_STARTS[other].some((start) => apiKey.startsWith(start)),
  );
}
