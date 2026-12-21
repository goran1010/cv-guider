type LlmErrorKind =
  | "auth"
  | "rate-limit"
  | "too-large"
  | "bad-request"
  | "provider"
  | "network"
  | "timeout"
  | "invalid-output";

interface LlmErrorDetails {
  status?: number | undefined;
  retryAfterSeconds?: number | undefined;
  // the provider's own message or the validation errors, for logs and bug reports
  detail?: string | undefined;
  cause?: unknown;
}

// message is written to be shown to the user as it is
class LlmError extends Error {
  override readonly name = "LlmError";
  readonly kind: LlmErrorKind;
  readonly status: number | undefined;
  readonly retryAfterSeconds: number | undefined;
  readonly detail: string | undefined;

  constructor(
    kind: LlmErrorKind,
    message: string,
    { status, retryAfterSeconds, detail, cause }: LlmErrorDetails = {},
  ) {
    super(message, { cause });
    this.kind = kind;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
    this.detail = detail;
  }
}

export { LlmError };
export type { LlmErrorDetails, LlmErrorKind };
