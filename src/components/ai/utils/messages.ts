import { LlmError, PROVIDERS, type AiSettings } from "../../../core/index.ts";

// howToShorten: what to do about a request that's too large, which depends on the task
export function errorMessage(
  error: unknown,
  { provider }: AiSettings,
  howToShorten?: string,
): string {
  if (!(error instanceof LlmError)) {
    return "Something went wrong in the app. Reload the page and try again.";
  }
  if (error.kind === "too-large" && howToShorten !== undefined) {
    return `${error.message} ${howToShorten}`;
  }
  return error.kind === "auth" && provider === "gemini"
    ? `${error.message} If you've just made it, wait a minute and test again.`
    : error.message;
}

// the other model the app knows works, which has a quota of its own
export function otherModel({ provider, model }: AiSettings): string {
  const { defaultModel, fallbackModel } = PROVIDERS[provider];
  return model === defaultModel ? fallbackModel : defaultModel;
}

const OTHER_MODEL_MAY_HELP = new Set<LlmError["kind"]>([
  "rate-limit",
  "provider",
  "timeout",
  "invalid-output",
]);

export interface NextSteps {
  // false when the same request would only fail again
  tryAgain: boolean;
  otherModel: boolean;
  settings: boolean;
}

export function nextSteps(
  error: unknown,
  { provider, model }: AiSettings,
): NextSteps {
  const kind = error instanceof LlmError ? error.kind : undefined;
  // the default model is the one that takes the most
  const isSmaller =
    kind === "too-large" && model !== PROVIDERS[provider].defaultModel;
  const settings = kind === "auth" || kind === "bad-request";
  return {
    tryAgain: !settings,
    otherModel:
      isSmaller || (kind !== undefined && OTHER_MODEL_MAY_HELP.has(kind)),
    settings,
  };
}
