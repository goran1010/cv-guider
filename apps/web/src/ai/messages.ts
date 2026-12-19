import { LlmError, PROVIDERS, type AiSettings } from "@cv-guider/core";

export function errorMessage(error: unknown, { provider }: AiSettings): string {
  if (!(error instanceof LlmError)) {
    return "Something went wrong in the app. Reload the page and try again.";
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

export function nextSteps(error: unknown): NextSteps {
  const kind = error instanceof LlmError ? error.kind : undefined;
  const settings = kind === "auth" || kind === "bad-request";
  return {
    tryAgain: !settings,
    otherModel: kind !== undefined && OTHER_MODEL_MAY_HELP.has(kind),
    settings,
  };
}
