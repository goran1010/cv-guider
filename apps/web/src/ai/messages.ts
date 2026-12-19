import { LlmError, type AiSettings } from "@cv-guider/core";

export function errorMessage(error: unknown, { provider }: AiSettings): string {
  if (!(error instanceof LlmError)) {
    return "Something went wrong in the app. Reload the page and try again.";
  }
  return error.kind === "auth" && provider === "gemini"
    ? `${error.message} If you've just made it, wait a minute and test again.`
    : error.message;
}
